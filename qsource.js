// 공통 문제 은행(seoyuha.github.io/qbank · Firebase english-qbank)에서 7~12단원 문제를 불러와 게임 문제 형식으로 바꿈
// 순서: 문제 은행(인터넷) → 마지막으로 받은 저장본(data/qbank-cache.json) → 함께 넣어 둔 기본본(qbank-seed.json) → 게임 내장 문제
'use strict';
const fs = require('fs');
const path = require('path');
const BANK = require('./bank.js');

const URL = process.env.QBANK_URL || 'https://english-qbank-default-rtdb.asia-southeast1.firebasedatabase.app/qbank/g6.json';
const CACHE = path.join(path.dirname(process.env.DATA_FILE || path.join(__dirname, 'data', 'store.json')), 'qbank-cache.json');
const SEED = path.join(__dirname, 'qbank-seed.json');
const UNITS = [7, 8, 9, 10, 11, 12];
const BUILTIN = JSON.parse(JSON.stringify(BANK.UNITS));
const status = { source: 'builtin', at: 0, units: {}, error: '' };

const arr = x => (Array.isArray(x) ? x : Object.values(x || {})).filter(Boolean);
const norm = s => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = s => s.trim().split(/\s+/).length;
function uniq(list, key) { const seen = new Set(); return list.filter(x => { const k = key(x); if (!k || seen.has(k)) return false; seen.add(k); return true; }); }
function others(correct, pool, n) { const c = norm(correct); return BANK.shuffle(uniq(pool.filter(p => norm(p) && norm(p) !== c), norm)).slice(0, n); }
// 우리말을 영어로 옮긴 낱말(tag culture)은 한글을 함께 보여 줌: songpyeon (송편)
function enLabel(w) {
  const ko = String(w.ko || '').split(',')[0].trim();
  if (w.tag === 'culture' && ko && !/\(/.test(w.en) && /^[A-Za-z]/.test(w.en) && /[가-힣]/.test(ko) && ko.length <= 6) return w.en + ' (' + ko + ')';
  return w.en;
}

function convert(u, d) {
  const W = uniq(arr(d.words).filter(w => w.en && w.ko).map(w => ({ en: String(w.en).trim(), ko: String(w.ko).trim(), emoji: w.emoji || '', ex: String(w.ex || '').trim(), tag: w.tag || '' })), w => norm(w.en));
  const T = uniq(arr(d.talks).filter(t => t.q && t.a).map(t => ({ q: String(t.q).trim(), a: String(t.a).trim(), ko: String(t.ko || '').trim() })), t => norm(t.q + '|' + t.a));
  const S = uniq(arr(d.sents).filter(s => s.en).map(s => ({ en: String(s.en).trim(), ko: String(s.ko || '').trim(), blank: String(s.blank || '').trim() })), s => norm(s.en));
  if (W.length < 4 || (S.length + T.length) < 4) return null;
  const out = { t: d.title || BUILTIN[u].t, ko: BUILTIN[u].ko, words: [], blank: [], talk: [], order: [], read: [], code: [] };
  out.words = W.map(w => [enLabel(w), w.ko]);
  // 빈칸: 문장 + 낱말 예문
  const blankPool = S.map(s => s.blank).concat(W.filter(w => w.tag !== 'phrase').map(w => w.en)).filter(Boolean);
  const bl = [];
  S.forEach(s => { if (s.blank && new RegExp('\\b' + esc(s.blank) + '\\b').test(s.en)) bl.push({ en: s.en, b: s.blank, ko: s.ko }); });
  W.forEach(w => { if (w.ex && w.tag !== 'phrase' && new RegExp('\\b' + esc(w.en) + '\\b').test(w.ex)) bl.push({ en: w.ex, b: w.en, ko: '' }); });
  uniq(bl, x => norm(x.en)).forEach(x => {
    const ws = others(x.b, blankPool, 2); if (ws.length < 2) return;
    out.blank.push([x.en.replace(new RegExp('\\b' + esc(x.b) + '\\b'), '___'), x.b, ws, x.ko]);
  });
  // 대화: 같은 질문의 다른 대답은 오답에서 뺌
  const allA = T.map(t => t.a);
  T.forEach(t => {
    const same = T.filter(x => norm(x.q) === norm(t.q)).map(x => norm(x.a));
    let ws = others(t.a, allA.filter(a => !same.includes(norm(a))), 2);
    if (ws.length < 2) ws = ws.concat(others(t.a, OTHER_ANSWERS(u).filter(a => !same.includes(norm(a))), 2 - ws.length));
    if (ws.length < 2) return;
    out.talk.push([t.q, t.a, ws, (t.ko.split(' - ')[0] || '').trim()]);
  });
  // 문장 배열
  out.order = uniq(S.filter(s => words(s.en) >= 3 && words(s.en) <= 9).map(s => [s.en, s.ko]).concat(T.filter(t => words(t.a) >= 3 && words(t.a) <= 9).map(t => [t.a, (t.ko.split(' - ')[1] || '').trim()])), x => norm(x[0]));
  // 읽기: 문장 2~3개를 이어 짧은 글로, 뜻에 맞는 문장 고르기
  const withKo = S.filter(s => s.ko);
  for (let k = 0; k < 6 && withKo.length >= 5; k++) {
    const pick3 = BANK.shuffle(withKo).slice(0, 3), target = pick3[Math.floor(Math.random() * 3)];
    const ws = others(target.en, withKo.filter(s => !pick3.includes(s)).map(s => s.en), 2);
    if (ws.length < 2) continue;
    out.read.push({ p: pick3.map(s => s.en).join(' '), q: '"' + target.ko + '" — 이 뜻의 문장을 글에서 찾아 고르세요.', a: target.en, w: ws });
  }
  // 공동 암호: 예문이 있는 낱말 — 단서를 팀원에게 나눠 줌(그림 / 빈칸 예문 / 글자 수)
  W.filter(w => w.ex && w.tag !== 'phrase' && new RegExp('\\b' + esc(w.en) + '\\b', 'i').test(w.ex) && /^[A-Za-z]/.test(w.en)).forEach(w => {
    const ws = others(enLabel(w), W.filter(x => x !== w && x.tag !== 'phrase').map(enLabel), 3); if (ws.length < 3) return;
    out.code.push({ a: enLabel(w), ko: w.ko, w: ws, clues: [
      '예문: ' + w.ex.replace(new RegExp('\\b' + esc(w.en) + '\\b', 'i'), '_____'),
      (w.emoji ? '그림 힌트: ' + w.emoji + '  ' : '') + '첫 글자는 "' + w.en[0] + '"',
      '모두 ' + w.en.replace(/\s/g, '').length + '글자' + (w.en.includes(' ') ? ' (두 낱말)' : '') + ', 끝 글자는 "' + w.en[w.en.length - 1] + '"'] });
  });
  // 모자라면 내장 문제로 보충
  ['blank', 'talk', 'order', 'read', 'code'].forEach(k => { if (out[k].length < 2) out[k] = out[k].concat(BUILTIN[u][k]); });
  return out;
}
let OTHER = {};
function OTHER_ANSWERS(u) { return OTHER[u] || []; }

function apply(all, source) {
  const got = {};
  OTHER = {};
  UNITS.forEach(u => { const d = all && (all['u' + u] || all[u]); OTHER[u] = UNITS.filter(x => x !== u).flatMap(x => arr(((all || {})['u' + x] || {}).talks).map(t => t.a)).filter(Boolean); got[u] = d; });
  let n = 0;
  UNITS.forEach(u => {
    const c = got[u] ? convert(u, got[u]) : null;
    BANK.UNITS[u] = c || BUILTIN[u];
    status.units[u] = c ? { words: c.words.length, blank: c.blank.length, talk: c.talk.length, order: c.order.length, src: source } : { src: 'builtin' };
    if (c) n++;
  });
  if (n) { status.source = source; status.at = Date.now(); }
  return n;
}

async function refresh() {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
    const r = await fetch(URL, { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const all = await r.json();
    if (apply(all, 'online')) {
      try { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(all)); } catch (e) { }
      status.error = ''; console.log('문제 은행: 인터넷에서 불러옴'); return status;
    }
    throw new Error('7~12단원 자료가 비어 있음');
  } catch (e) {
    status.error = String(e.message || e);
    if (status.source === 'online') return status; // 이미 받은 것이 있으면 그대로
    try { if (fs.existsSync(CACHE) && apply(JSON.parse(fs.readFileSync(CACHE, 'utf8')), 'cache')) { console.log('문제 은행: 저장본 사용'); return status; } } catch (e2) { }
    try { if (fs.existsSync(SEED) && apply(JSON.parse(fs.readFileSync(SEED, 'utf8')), 'seed')) { console.log('문제 은행: 기본본 사용 (' + status.error + ')'); return status; } } catch (e3) { }
    console.log('문제 은행: 게임 내장 문제 사용');
    return status;
  }
}
setInterval(() => { refresh(); }, 10 * 60 * 1000).unref();
module.exports = { refresh, status, convert, apply };
