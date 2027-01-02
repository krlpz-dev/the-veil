// Where a line can be cut. Japanese and Chinese have no spaces: there it is between two words, never before a mark that closes nor after one that opens, and a number keeps what it counts.
//   pieces(text)   -> [{ w, gap }]   gap: what stands between it and the one before, '' or ' '
//   long(text)     how many letters it is worth for whoever reads it: one of theirs says as much as two or three of ours
const CJ = /[\u3040-\u30ff\u3400-\u9fff]/, SHUTS = /^[、。，．：；！？」』）〉》〕】ー・…—%’”,.!?:;)]/, OPENS = /[「『（〈《〔【‘“(]$/, COUNTS = /[一二三四五六七八九十百千兩]+$/, KANA = /^[\u3040-\u309f]{1,2}$/, cutters = {};
const words = (text) => { if (typeof Intl === 'undefined' || !Intl.Segmenter) return [...text]; const id = /[\u3040-\u30ff]/.test(text) ? 'ja' : 'zh-TW'; return [...(cutters[id] ||= new Intl.Segmenter(id, { granularity: 'word' })).segment(text)].map((s) => s.segment); };
export const tight = (text) => CJ.test(text);
export function pieces(text) {
  if (!tight(text)) return text.split(' ').map((w, i) => ({ w, gap: i ? ' ' : '' }));
  const out = []; let gap = '';
  for (const s of words(text)) {
    if (s === ' ') { gap = ' '; continue; } const last = out.at(-1);
    if (last && !gap && (SHUTS.test(s) || KANA.test(s) || OPENS.test(last.w) || /\u00a0$/.test(last.w) || s === '\u00a0' || ((/[\d+×]$/.test(last.w) || COUNTS.test(last.w)) && !OPENS.test(s)))) last.w += s; else { out.push({ w: s, gap }); gap = ''; }
  }
  return out;
}
// How wide it is, in halves of a letter of theirs: one of ours is about that.
export const broad = (text) => { let n = 0; for (const c of text) n += /[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7a3\uff00-\uffef]/.test(c) ? 2 : 1; return n; };
export const long = (text) => { let n = 0; for (const c of text) n += /[\u3040-\u30ff\u3400-\u9fff]/.test(c) ? 2.6 : /[\uac00-\ud7a3]/.test(c) ? 2 : 1; return n; };
// Two sentences one after the other: in Japanese and in Chinese nothing stands between them, the mark has its own room.
export const flows = (...l) => l.filter(Boolean).join(' ').replace(/([。：]) /g, '$1');
