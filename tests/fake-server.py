#!/usr/bin/env python3
# ============================================================
# 測試用伺服器（只在自己電腦上用，不會上傳到網站）
#   python3 tests/fake-server.py      → 打開 http://localhost:8765
# 功能：
#   1. 和 python3 -m http.server 一樣提供網站檔案
#   2. 自動把 config.js 的 SUBMIT_URL 換成「假的 Google 試算表」
#      （/__submit），送出的成績會記在 tests/submissions.log
#   3. /__submissions  查看收到的成績（JSON）
#      /__fail?on=1    模擬斷線（送不出去），/__fail?on=0 恢復
# ============================================================
import json, os, re, sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8765'))
LOG = os.path.join(ROOT, 'tests', 'submissions.log')
state = {'fail': False}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_text(self, body, ctype='application/json; charset=utf-8'):
        data = body.encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == '/config.js':
            src = open(os.path.join(ROOT, 'config.js'), encoding='utf-8').read()
            src = re.sub(r"export const SUBMIT_URL = '.*?';", f"export const SUBMIT_URL = 'http://localhost:{PORT}/__submit';", src)
            return self.send_text(src, 'text/javascript; charset=utf-8')
        if u.path == '/__submissions':
            rows = []
            if os.path.exists(LOG):
                rows = [json.loads(l) for l in open(LOG, encoding='utf-8') if l.strip()]
            return self.send_text(json.dumps(rows, ensure_ascii=False))
        if u.path == '/__fail':
            state['fail'] = parse_qs(u.query).get('on', ['1'])[0] == '1'
            return self.send_text(json.dumps(state))
        if u.path == '/__reset':
            if os.path.exists(LOG):
                os.remove(LOG)
            return self.send_text('{"ok":true}')
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != '/__submit':
            self.send_error(404); return
        n = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(n).decode('utf-8')
        if state['fail']:
            # 模擬斷線：不回應直接關閉，瀏覽器會當成網路錯誤
            self.close_connection = True
            self.connection.shutdown(2)
            return
        with open(LOG, 'a', encoding='utf-8') as f:
            f.write(json.dumps(json.loads(body), ensure_ascii=False) + '\n')
        self.send_text('{"ok":true}')

    def log_message(self, fmt, *args):
        sys.stderr.write('[server] ' + (fmt % args) + '\n')


if __name__ == '__main__':
    print(f'測試伺服器：http://localhost:{PORT}  （成績記錄：tests/submissions.log）', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
