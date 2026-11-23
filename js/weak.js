// ============================================================
// 「還不熟」單字清單：存在這台裝置，用單字 id 記錄
// 單字卡、課文填空、單字挑戰共用
// ============================================================
import { load, save } from './util.js';

const KEY = 'er.weak';
let weak = new Set(load(KEY, []));

export const isWeak = id => weak.has(id);
export const weakCount = ids => ids ? ids.filter(id => weak.has(id)).length : weak.size;
export function addWeak(id) { weak.add(id); save(KEY, [...weak]); }
export function removeWeak(id) { weak.delete(id); save(KEY, [...weak]); }
