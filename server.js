// 꼬마 왕관 원정대 · ENGLISH CROWN QUEST — 실시간 협동 서버
// © 2026 seoyuha · 무단 복제·재가공·재배포 금지
'use strict';
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const CQ = require('./public/shared.js');
const BANK = require('./bank.js');
const store = require('./store.js');
const QSRC = require('./qsource.js');

const PORT = process.env.PORT || 3000;
const TEACHER_PASSWORD = process.env.TEACHER_PASSWORD || process.env.TEACHER_PASS || crypto.randomBytes(24).toString('hex');
const CLASSES = (process.env.CLASSES || '6-8,6-9,6-10').split(',').map(s => s.trim()).filter(Boolean);
const TS = CQ.TS, PW = CQ.PHYS.W, PH = CQ.PHYS.H;

const sha = s => crypto.createHash('sha256').update(String(s)).digest();
function checkTeacher(pw) { try { return crypto.timingSafeEqual(sha(pw), sha(TEACHER_PASSWORD)); } catch (e) { return false; } }
function hashPw(pw, salt) { return crypto.scryptSync(String(pw), salt, 32).toString('hex'); }
const rid = n => crypto.randomBytes(n || 12).toString('hex');
const now = () => Date.now();
const clsLabel = c => c.replace(/^6-/, '6학년 ') + '반';

const app = express();
app.use(express.json({ limit: '8mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.get('/healthz', (req, res) => res.send('ok'));
// 선생님이 나중에 넣을 그림(public/img/custom/char_0~7.png)이 있는지 알려 줌
app.get('/api/assets', (req, res) => {
  const fs = require('fs'); const dir = path.join(__dirname, 'public', 'img', 'custom');
  let chars = [];
  try { chars = fs.readdirSync(dir).map(f => (/^char_(\d)\.png$/.exec(f) || [])[1]).filter(x => x != null).map(Number); } catch (e) { }
  res.json({ chars });
});
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false }, pingInterval: 10000, pingTimeout: 20000 });

// ---------------- 세션 ----------------
const sessions = new Map(); // token -> {cls, num, exp}
const teacherTokens = new Map(); // token -> exp
function newSession(cls, num) { const t = rid(16); sessions.set(t, { cls, num, exp: now() + 14 * 3600e3 }); return t; }
function getSession(t) { const s = sessions.get(t); if (!s || s.exp < now()) { sessions.delete(t); return null; } return s; }
function teacherOk(t) { const e = teacherTokens.get(t); return !!(e && e > now()); }

// ---------------- 반(방) ----------------
const rooms = {};
function defaultSettings() {
  return { aiFill: true, dark: true, units: [7, 8, 9, 10, 11, 12], hints: 3, keyPer: 1, timeScale: 1, quickAdvance: true, regularLimit: false, signals: true, autoJoin: true, lateMin: 3, lateWait: 30 };
}
function room(cls) {
  if (!rooms[cls]) rooms[cls] = { cls, mode: 'regular', status: 'lobby', settings: defaultSettings(), online: new Map(), teams: [], teamOf: {}, startedAt: 0, pausedAt: 0, manual: false, waiting: [], kicked: new Set() };
  return rooms[cls];
}
CLASSES.forEach(room);

const AI_BASE = 9000;
const isAI = n => n >= AI_BASE;
function accountName(cls, num) {
  if (isAI(num)) return '🤖 AI ' + (num - AI_BASE + 1);
  const a = (store.get().accounts[cls] || {})[num];
  return (a && a.name) ? a.name : '친구';
}
// 별명 → 내부 번호 (같은 반에서 같은 별명은 같은 사람으로 이어짐)
function nickId(cls, nick) {
  const D = store.get();
  const acc = D.accounts[cls] = D.accounts[cls] || {};
  const key = nick.toLowerCase();
  for (const [id, a] of Object.entries(acc)) if ((a.name || '').toLowerCase() === key) return +id;
  const ids = Object.keys(acc).map(Number);
  const id = (ids.length ? Math.max(...ids) : 0) + 1;
  acc[id] = { name: nick, created: now() }; store.save();
  return id;
}

// ---------------- 팀 ----------------
const TEAM_NAMES = ['빨강 왕관', '파랑 왕관', '노랑 왕관', '초록 왕관', '분홍 왕관', '하양 왕관', '주황 왕관', '먹색 왕관'];
function autoTeams(R) {
  const nums = [...R.online.entries()].filter(([n, o]) => o.sid).map(([n]) => n);
  const shuffled = BANK.shuffle(nums);
  // 5~6명 팀: 6명씩 묶을 수 있는 만큼 팀 수를 정하고 고르게 나눔
  const count = Math.max(1, Math.ceil(shuffled.length / 6));
  const teams = [];
  for (let i = 0; i < count; i++) teams.push(newTeam(R, i + 1));
  shuffled.forEach((n, i) => teams[i % count].members.push(n));
  R.teams = teams; R.teamOf = {};
  teams.forEach(t => t.members.forEach(n => { R.teamOf[n] = t.id; }));
  fillAI(R);
}
// 5명이 안 되는 팀은 AI 친구로 채움
function fillAI(R) {
  let k = 0;
  R.teams.forEach(T => {
    T.members = T.members.filter(n => !isAI(n));
    if (R.settings.aiFill !== false && T.members.length > 0) while (T.members.length < 5) T.members.push(AI_BASE + (k++));
  });
}
function newTeam(R, id) {
  return { id, name: TEAM_NAMES[(id - 1) % 8], members: [], list: [], idx: 0, S: null, phase: 'idle', score: 0, coop: 0, results: [], resultUntil: 0 };
}
// ---------------- 자동 배정 · 늦게 온 친구 · 내보내기 ----------------
const humansOf = T => T.members.filter(n => !isAI(n));
function freeTeamId(R) { let i = 1; while (R.teams.some(t => t.id === i)) i++; return i; }
function addTeam(R) { const T = newTeam(R, freeTeamId(R)); R.teams.push(T); R.teams.sort((a, b) => a.id - b.id); return T; }
function tellTeam(R, n) { const T = R.teams.find(t => t.id === R.teamOf[n]); if (T) personal(R, n, 'team', { id: T.id, name: T.name }); }
function nextAIId(R) { let m = AI_BASE - 1; R.teams.forEach(t => t.members.forEach(n => { if (isAI(n) && n > m) m = n; })); return m + 1; }
// 게임 중인 팀에 AI를 더할 때 (다른 팀 AI 번호와 겹치지 않게)
function fillTeamAI(R, T) {
  if (R.settings.aiFill === false || !humansOf(T).length) return;
  while (T.members.length < 5) {
    const a = nextAIId(R); T.members.push(a);
    if (T.S) { const i = T.members.length - 1; T.S.players[a] = { x: 0, y: 0, vx: 0, vy: 0, f: 1, a: 0, c: i % 8, conn: true, push: 0, pushBox: -1, lastPush: 0, ai: { solveAt: 12 + Math.random() * 25, task: null, think: 0 } }; T.S.qCount[a] = 0; T.S.hints[a] = 0; T.S.contrib[a] = { plate: 0, key: 0, push: 0, signal: 0 }; spawnPlayer(T.S, a, i); }
  }
}
// 대기실: 5~6명씩 고르게 (이미 정해진 팀은 최대한 그대로 두고 필요한 만큼만 옮김)
function rebalance(R) {
  const moved = new Set();
  const H = R.teams.reduce((a, t) => a + humansOf(t).length, 0);
  const count = Math.max(1, Math.ceil(H / 6));
  while (R.teams.length < count) addTeam(R);
  // 사람이 없는 팀은 정리
  R.teams = R.teams.filter(t => humansOf(t).length || R.teams.length <= count ? true : false);
  while (R.teams.length > count) {
    R.teams.sort((a, b) => humansOf(a).length - humansOf(b).length);
    const gone = R.teams.shift();
    humansOf(gone).forEach(n => { R.teams.sort((a, b) => humansOf(a).length - humansOf(b).length); R.teams[0].members.push(n); moved.add(n); });
  }
  for (let guard = 0; guard < 50; guard++) {
    R.teams.sort((a, b) => humansOf(a).length - humansOf(b).length);
    const lo = R.teams[0], hi = R.teams[R.teams.length - 1];
    if (humansOf(hi).length - humansOf(lo).length <= 1) break;
    const hs = humansOf(hi), n = hs[hs.length - 1];
    hi.members = hi.members.filter(x => x !== n); lo.members.push(n); moved.add(n);
  }
  R.teams.sort((a, b) => a.id - b.id);
  // 대기실에서는 팀 번호를 1팀부터 다시 매김 (번호가 바뀐 친구에게도 알림)
  R.teams.forEach((t, i) => { if (t.id !== i + 1) { humansOf(t).forEach(n => moved.add(n)); t.id = i + 1; t.name = TEAM_NAMES[i % 8]; } });
  R.teamOf = {}; R.teams.forEach(t => humansOf(t).forEach(n => { R.teamOf[n] = t.id; }));
  fillAI(R);
  return moved;
}
function lobbyPlace(R, n) {
  if (R.teamOf[n]) return;
  if (R.manual && R.teams.length) {
    // 선생님이 직접 손본 뒤에는 다른 친구를 옮기지 않고, 빈자리가 있는 팀에 넣음
    R.teams.sort((a, b) => humansOf(a).length - humansOf(b).length);
    let T = R.teams.find(t => humansOf(t).length < 6);
    if (!T) T = addTeam(R);
    T.members.push(n); R.teamOf[n] = T.id; R.teams.sort((a, b) => a.id - b.id); fillAI(R); tellTeam(R, n);
    return;
  }
  if (!R.teams.length) addTeam(R);
  R.teams.sort((a, b) => humansOf(a).length - humansOf(b).length);
  R.teams[0].members.push(n);
  const moved = rebalance(R); moved.add(n);
  moved.forEach(m => tellTeam(R, m));
}
// 게임 중인 팀에 한 명 넣기 (AI 자리가 있으면 AI와 바꿈)
function placeLive(R, n, dest) {
  const ai = dest.members.find(isAI);
  if (ai != null) { dest.members = dest.members.filter(x => x !== ai); if (dest.S) delete dest.S.players[ai]; }
  dest.members.push(n); R.teamOf[n] = dest.id;
  if (dest.S) {
    const i = dest.members.length - 1;
    dest.S.players[n] = { x: 0, y: 0, vx: 0, vy: 0, f: 1, a: 0, c: i % 8, conn: !!sockOf(R, n), push: 0, pushBox: -1, lastPush: 0 };
    dest.S.qCount[n] = 0; dest.S.hints[n] = R.settings.hints; dest.S.contrib[n] = { plate: 0, key: 0, push: 0, signal: 0 };
    spawnPlayer(dest.S, n, i); touchDyn(dest.S);
    dest.members.forEach(m => sendStage(R, dest, m));
  } else if (R.status === 'playing' || R.status === 'paused') {
    fillTeamAI(R, dest); dest.list = stageList(R); dest.idx = 0; dest.score = 0; dest.coop = 0; dest.results = []; startStage(R, dest, 0);
  }
  tellTeam(R, n);
}
function removeFromTeam(R, n) {
  const T = R.teams.find(t => t.members.includes(n));
  delete R.teamOf[n];
  if (!T) return;
  T.members = T.members.filter(x => x !== n);
  if (T.S) {
    delete T.S.players[n]; delete T.S.pend[n]; delete T.S.escaped[n];
    if (T.S.key.holder === n) { const p = T.S.key; p.st = 'free'; p.holder = null; }
    if (humansOf(T).length) { fillTeamAI(R, T); touchDyn(T.S); T.members.forEach(m => sendStage(R, T, m)); }
  }
  if (!humansOf(T).length) R.teams = R.teams.filter(t => t !== T);
}
function waitInfo(R) { return { count: R.waiting.length, need: Math.max(1, R.settings.lateMin || 3) }; }
function tellWaiting(R) { const w = waitInfo(R); R.waiting.forEach(e => personal(R, e.n, 'wait', w)); }
// 늦게 온 친구: 정해진 수가 모이면 새 팀으로 출발
function tryLate(R) {
  if (R.status !== 'playing' && R.status !== 'paused') return;
  R.waiting = R.waiting.filter(e => { const o = R.online.get(e.n); return o && o.sid && !R.teamOf[e.n]; });
  const need = Math.max(1, R.settings.lateMin || 3);
  if (R.waiting.length >= need) {
    const ns = R.waiting.map(e => e.n); R.waiting = [];
    const k = Math.ceil(ns.length / 6);
    const fresh = []; for (let i = 0; i < k; i++) fresh.push(addTeam(R));
    ns.forEach((n, i) => { fresh[i % k].members.push(n); R.teamOf[n] = fresh[i % k].id; });
    fresh.forEach(T => { fillTeamAI(R, T); T.list = stageList(R); T.idx = 0; T.score = 0; T.coop = 0; T.results = []; startStage(R, T, 0); humansOf(T).forEach(n => tellTeam(R, n)); });
    teacherPush(R);
    return;
  }
  tellWaiting(R);
}
// 강제 배정: AI 자리가 있으면 AI와 바꾸고, 없으면 사람이 가장 적은 팀에 넣음
function forcePlace(R, n) {
  const live = R.teams.filter(T => T.S && T.phase !== 'done' && humansOf(T).length < 8);
  if (!live.length) { const T = addTeam(R); placeLive(R, n, T); return T; }
  const byFew = (a, b) => humansOf(a).length - humansOf(b).length;
  const dest = live.filter(T => T.members.some(isAI)).sort(byFew)[0] || live.sort(byFew)[0];
  placeLive(R, n, dest);
  teamToast(R, dest, '🙌 ' + accountName(R.cls, n) + ' 친구가 팀에 들어왔어요!', 'good');
  return dest;
}
// 교사 [팀 없애기]: 그 팀을 지우고 사람은 다른 팀으로 옮김
function deleteTeam(R, id) {
  const T = R.teams.find(t => t.id === id);
  if (!T) return { err: '팀을 찾지 못했어요.' };
  const others = R.teams.filter(t => t !== T);
  if (!others.length) return { err: '마지막 남은 팀은 없앨 수 없어요. 다른 팀이 있을 때 없애 주세요.' };
  const hs = humansOf(T);
  const live = R.status === 'playing' || R.status === 'paused';
  const dests = live ? others.filter(t => t.S && t.phase !== 'done') : others;
  if (!dests.length) return { err: '옮겨 갈 진행 중인 팀이 없어요.' };
  const room = dests.reduce((a, t) => a + Math.max(0, 8 - humansOf(t).length), 0);
  if (room < hs.length) return { err: '다른 팀에 자리가 모자라요(한 팀 8명까지). 학생 칸의 팀 선택으로 몇 명을 먼저 옮겨 주세요.' };
  R.teams = others;
  hs.forEach(n => delete R.teamOf[n]);
  if (live) hs.forEach(n => forcePlace(R, n));
  else {
    hs.forEach(n => {
      const dest = R.teams.slice().sort((a, b) => humansOf(a).length - humansOf(b).length)[0];
      dest.members.push(n); R.teamOf[n] = dest.id;
    });
    R.manual = true; fillAI(R);
    hs.forEach(n => tellTeam(R, n));
  }
  hs.forEach(n => personal(R, n, 'toast', { text: '🏠 선생님이 ' + T.name + ' 팀을 없앴어요. 새 팀으로 옮겼어요.', kind: 'teacher' }));
  return { ok: true, moved: hs.length };
}
// 정한 시간 동안 새 팀 인원이 안 모이면 강제 배정
function lateFallback(R) {
  if (R.status !== 'playing' || !R.waiting.length || !(R.settings.lateWait > 0)) return;
  const t = now(); let changed = false;
  R.waiting = R.waiting.filter(e => {
    if (t - e.at < R.settings.lateWait * 1000) return true;
    forcePlace(R, e.n); changed = true; return false;
  });
  if (changed) { tellWaiting(R); teacherPush(R); }
}
// 교사 [자동 배정] 버튼: 팀이 없는 학생을 지금 바로 배정
function assignNow(R) {
  const un = [...R.online.entries()].filter(([n, o]) => o.sid && !R.teamOf[n]).map(([n]) => n);
  if (R.status === 'playing' || R.status === 'paused') {
    R.waiting = R.waiting.filter(e => !un.includes(e.n));
    const need = Math.max(1, R.settings.lateMin || 3);
    if (un.length >= need) { un.forEach(n => R.waiting.push({ n, at: now() })); tryLate(R); }
    else un.forEach(n => forcePlace(R, n));
    tellWaiting(R);
  } else {
    if (!R.teams.length || !R.manual) { R.manual = false; un.forEach(n => { if (!R.teams.length) addTeam(R); R.teams.sort((a, b) => humansOf(a).length - humansOf(b).length); R.teams[0].members.push(n); }); rebalance(R); R.teams.forEach(T => humansOf(T).forEach(n => tellTeam(R, n))); }
    else un.forEach(n => lobbyPlace(R, n));
  }
  return un.length;
}
function assignOnJoin(R, n) {
  if (R.teamOf[n] || R.settings.autoJoin === false) return;
  if (R.status === 'playing' || R.status === 'paused') {
    if (!R.waiting.some(e => e.n === n)) R.waiting.push({ n, at: now() });
    tryLate(R);
  } else lobbyPlace(R, n);
}

function stageList(R) {
  if (R.mode === 'quick') return CQ.QUICK.slice();
  const units = R.settings.units.slice().sort((a, b) => a - b);
  const list = CQ.STAGES.filter(s => s.world >= 7 && s.world <= 12 && units.includes(s.world)).map(s => s.id);
  if (units.length >= 2 || R.settings.withFinal) list.push('final');
  return list;
}

// ---------------- 스테이지 상태 ----------------
function stageDef(id) { return CQ.STAGES.find(s => s.id === id); }
function connectedMembers(R, T) { return T.members.filter(n => { if (isAI(n)) return false; const o = R.online.get(n); return o && o.sid; }); }
function aiMembers(T) { return T.members.filter(isAI); }

function startStage(R, T, idx) {
  T.idx = idx;
  const id = T.list[idx];
  const st = stageDef(id);
  const L = CQ.parseStage(st);
  const unit = st.world === 13 ? 0 : st.world;
  const S = {
    id, st, L, unit, elapsed: 0, limit: Math.round(st.time * (R.settings.timeScale || 1)),
    players: {}, boxes: [], levers: {}, solved: {}, crown: {}, gates: {}, plates: {},
    seq: {}, choice: {}, code: {}, key: { st: 'locked', x: L.cage.x * TS + 3, y: L.cage.y * TS + 2, holder: null },
    door: false, escaped: {}, checkpoint: -1, qCount: {}, foods: {}, hints: {}, coopOpened: 0, cleared: false,
    dynVer: 1, sentVer: 0, pend: {}, contrib: {}, buzz: {}, wrongPad: {}
  };
  L.objs.forEach(o => {
    if (o.t === 'box' || o.t === 'heavy') S.boxes.push({ id: S.boxes.length, x: o.x * TS, y: o.y * TS, vy: 0, heavy: o.t === 'heavy', hx: o.x * TS, hy: o.y * TS, moving: 0 });
    if (o.t === 'lever') S.levers[o.uid] = false;
    if (o.t === 'gate' || o.t === 'bridge') S.gates[o.key] = { open: false, timer: 0, hold: !!o.hold };
  });
  // 순서 스위치 낱말
  Object.keys(L.seqCount).forEach(qid => {
    const n = L.seqCount[qid];
    const sq = BANK.makeSeq(unit || 7 + Math.floor(Math.random() * 6), n);
    const pads = L.objs.filter(o => o.t === 'seq' && o.id === qid);
    const order = BANK.shuffle(pads.map((_, i) => i));
    const padWord = {}; pads.forEach((p, i) => { padWord[p.uid] = order[i]; });
    S.seq[qid] = { words: sq.words, ko: sq.ko, padWord, idx: 0, timer: 0, done: false };
  });
  // 선택 발판 문제
  Object.keys(L.choiceCount).forEach(zid => {
    const n = L.choiceCount[zid];
    const ch = BANK.makeChoice(unit || 7 + Math.floor(Math.random() * 6), n);
    const pads = L.objs.filter(o => o.t === 'choice' && o.id === zid);
    const padOpt = {}; pads.forEach((p, i) => { padOpt[oid(p)] = i; });
    S.choice[zid] = { prompt: ch.prompt, ko: ch.ko, opts: ch.opts, ans: ch.opts.indexOf(ch.ans), padOpt, on: false };
  });
  // 공동 암호
  L.objs.filter(o => o.t === 'term' && o.kind === 'code').forEach(o => {
    if (S.code[o.id]) return;
    const c = BANK.makeCode(unit || [9, 11, 12][Math.floor(Math.random() * 3)]);
    S.code[o.id] = { q: c, clues: c.clues, solved: false };
  });
  T.S = S; T.phase = 'play'; T.stageStart = now();
  const mem = connectedMembers(R, T);
  T.members.forEach((n, i) => {
    S.players[n] = { x: 0, y: 0, vx: 0, vy: 0, f: 1, a: 0, c: i % 8, conn: false, push: 0, pushBox: -1, lastPush: 0 };
    S.qCount[n] = 0; S.hints[n] = R.settings.hints; S.contrib[n] = { plate: 0, key: 0, push: 0, signal: 0 };
    spawnPlayer(S, n, i);
  });
  mem.forEach(n => { S.players[n].conn = true; });
  aiMembers(T).forEach(n => { const p = S.players[n]; p.conn = true; p.ai = { solveAt: 12 + Math.random() * 25, task: null, think: 0 }; });
  T.members.forEach(n => sendStage(R, T, n));
  touchDyn(S);
}
function oid(o) { return o.uid; }
function spawnPoint(S, i) {
  const L = S.L;
  let x = L.spawn.x, y = L.spawn.y;
  if (S.checkpoint >= 0) { const c = L.checkpoints[S.checkpoint]; x = c.x; y = c.y; }
  return { x: x * TS + 3 + ((i % 4) - 1.5) * 8, y: (y + 1) * TS - PH - 0.01 };
}
function spawnPlayer(S, n, i) {
  const p = S.players[n]; const sp = spawnPoint(S, i == null ? Object.keys(S.players).indexOf(String(n)) : i);
  p.x = sp.x; p.y = sp.y; p.vx = 0; p.vy = 0;
}

function sendStage(R, T, num) {
  const o = R.online.get(num); if (!o || !o.sid) return;
  const S = T.S; if (!S) return;
  const sock = io.sockets.sockets.get(o.sid); if (!sock) return;
  const myClues = {};
  const mem = T.members, mi = Math.max(0, mem.indexOf(num)), k = Math.max(1, mem.length);
  Object.entries(S.code).forEach(([id, c]) => {
    const n = c.clues.length;
    myClues[id] = k >= n ? [c.clues[mi % n]] : c.clues.filter((_, j) => j % k === mi);
  });
  const roster = T.members.map((n, i) => ({ num: n, name: accountName(R.cls, n), c: i % 8, ai: isAI(n) }));
  sock.emit('stage', {
    id: S.id, idx: T.idx, total: T.list.length, list: T.list, mode: R.mode, team: { id: T.id, name: T.name }, roster, me: num,
    limit: S.limit, showLimit: R.mode === 'quick' || R.settings.regularLimit, keyPer: R.settings.keyPer,
    seq: Object.fromEntries(Object.entries(S.seq).map(([k, v]) => [k, { words: v.words, ko: v.ko, padWord: v.padWord }])),
    choice: Object.fromEntries(Object.entries(S.choice).map(([k, v]) => [k, { prompt: v.prompt, ko: v.ko, opts: v.opts, padOpt: v.padOpt }])),
    clues: myClues, boxes: S.boxes.map(b => ({ id: b.id, x: b.x, y: b.y, heavy: b.heavy })), hints: S.hints[num],
    me_pos: { x: S.players[num].x, y: S.players[num].y }, signals: R.settings.signals, dark: R.settings.dark !== false
  });
}

// ---------------- 조건·장치 ----------------
function touchDyn(S) { S.dynVer++; }
function feetIn(p, tx, ty) {
  const cx = p.x + PW / 2, fy = p.y + PH;
  return cx >= tx * TS - 1 && cx <= tx * TS + TS + 1 && fy >= ty * TS + TS - 6 && fy <= ty * TS + TS + 3;
}
function overlapTile(p, tx, ty, pad) {
  pad = pad || 0;
  return p.x < tx * TS + TS + pad && p.x + PW > tx * TS - pad && p.y < ty * TS + TS + pad && p.y + PH > ty * TS - pad;
}
function boxOn(b, tx, ty) { const cx = b.x + TS / 2; return cx >= tx * TS && cx < tx * TS + TS && Math.abs((b.y + TS) - (ty * TS + TS)) < 3; }

function activePlayers(R, T) {
  const S = T.S; return connectedMembers(R, T).concat(aiMembers(T)).filter(n => S.players[n] && !S.escaped[n]);
}
function condTrue(R, T, c) {
  const S = T.S, L = S.L;
  const conn = Math.max(1, connectedMembers(R, T).length + aiMembers(T).length);
  if (S.solved[c]) return true;
  // 발판 그룹(plate: 모두 / hold: 하나라도)
  const plates = L.objs.filter(o => (o.t === 'plate' || o.t === 'hold') && o.g === c);
  if (plates.length) {
    const pressed = plates.filter(o => S.plates[oid(o)]).length;
    if (plates[0].t === 'hold') return pressed > 0;
    return pressed >= Math.min(plates.length, conn);
  }
  const pads = L.objs.filter(o => o.t === 'pad' && o.g === c);
  if (pads.length) return pads.some(o => S.plates[oid(o)]);
  const levers = L.objs.filter(o => o.t === 'lever' && o.id === c);
  if (levers.length) return levers.every(o => S.levers[o.uid]);
  if (S.seq[c]) return S.seq[c].done;
  if (S.choice[c]) return S.choice[c].on;
  if (S.code[c]) return S.code[c].solved;
  const crownTerm = L.objs.find(o => o.t === 'term' && o.kind === 'crown' && o.id === c);
  if (crownTerm) { const act = connectedMembers(R, T); return act.length > 0 && act.every(n => S.crown[n]); }
  return false;
}

function keyReady(R, T) {
  const S = T.S;
  const mem = connectedMembers(R, T);
  const per = R.settings.keyPer || 1;
  const need = Math.max(3, (mem.length + aiMembers(T).length) * per);
  const total = Object.values(S.qCount).reduce((a, b) => a + b, 0);
  const each = mem.every(n => (S.qCount[n] || 0) >= per);
  const cage = (S.L.cageNeed || []).every(c => condTrue(R, T, c));
  return { ok: total >= need && each && cage, total, need, each, cage };
}

function tickTeam(R, T, dt) {
  const S = T.S; if (!S || T.phase !== 'play' || S.cleared) return;
  const L = S.L;
  S.elapsed += dt;
  const act = activePlayers(R, T);
  // 발판 누름 (사람·상자)
  const prevPlates = S.plates; S.plates = {};
  for (const o of L.objs) {
    if (!['plate', 'hold', 'pad', 'seq', 'choice'].includes(o.t)) continue;
    const k = oid(o);
    let on = false, who = null;
    if (o.t !== 'pad') for (const n of act) { if (o.t === 'seq' && isAI(n)) continue; if (feetIn(S.players[n], o.x, o.y)) { on = true; who = n; break; } }
    if (!on && o.t !== 'seq' && o.t !== 'choice') for (const b of S.boxes) if (boxOn(b, o.x, o.y)) { on = true; break; }
    if (on) S.plates[k] = who || 'box';
    if (!!prevPlates[k] !== on) {
      touchDyn(S);
      if (['plate', 'hold', 'pad', 'choice'].includes(o.t)) {
        const sound = on ? 'plate' : 'plate_off';
        S.plateSoundAt = S.plateSoundAt || {};
        if (now() - (S.plateSoundAt[sound] || 0) >= 180) { S.plateSoundAt[sound] = now(); teamSfx(R, T, sound); }
      }
      if (on && o.t === 'seq' && !isAI(who)) stepSeq(R, T, o, who);
      if (on && o.t === 'choice' && !isAI(who)) stepChoice(R, T, o, who);
    }
  }
  // 선택 발판: 맞는 발판이 눌려 있는지
  for (const [zid, ch] of Object.entries(S.choice)) {
    const pads = L.objs.filter(o => o.t === 'choice' && o.id === zid);
    const on = pads.some(o => S.plates[oid(o)] && ch.padOpt[oid(o)] === ch.ans);
    if (on !== ch.on) { ch.on = on; touchDyn(S); }
  }
  // 발판 그룹·선택 발판: 0.8초 이상 유지되면 완료로 고정 (색깔 문처럼 '동시'가 필요한 것은 제외)
  S.latchT = S.latchT || {};
  const simulIds = new Set(); L.objs.forEach(o => { if (o.t === 'gate' && o.simul) o.need.forEach(c => simulIds.add(c)); });
  const groups = new Set(L.objs.filter(o => o.t === 'plate').map(o => o.g));
  Object.keys(S.choice).forEach(z => { if (!simulIds.has(z)) groups.add(z); });
  for (const g of groups) {
    if (S.solved[g]) continue;
    if (condTrue(R, T, g)) { S.latchT[g] = (S.latchT[g] || 0) + dt; if (S.latchT[g] >= 0.8) { S.solved[g] = true; touchDyn(S); if ((L.cageNeed || []).includes(g)) teamToast(R, T, '✅ 장치 완료! 열쇠 상자 조건이 하나 채워졌어요.', 'good'); } }
    else S.latchT[g] = 0;
  }
  // 순서 스위치 시간 제한
  for (const sq of Object.values(S.seq)) {
    if (!sq.done && sq.idx > 0) { sq.timer += dt; if (sq.timer > 30) { sq.idx = 0; sq.timer = 0; touchDyn(S); teamToast(R, T, '⏳ 시간이 지나 순서 스위치가 처음으로 돌아갔어요.'); } }
  }
  // 창살·다리
  for (const o of L.objs) {
    if (o.t !== 'gate' && o.t !== 'bridge') continue;
    const g = S.gates[o.key];
    const all = o.need.every(c => condTrue(R, T, c));
    if (g.hold) {
      if (all) { g.timer = 0.25; if (!g.open) { g.open = true; touchDyn(S); } }
      else if (g.open) { g.timer -= dt; if (g.timer <= 0) { if (!gateBlocked(S, o)) { g.open = false; touchDyn(S); } } }
      continue;
    }
    if (g.open) continue;
    if (all) {
      const plateCond = o.need.some(c => L.objs.some(x => (x.t === 'plate' || x.t === 'choice' || x.t === 'pad') && (x.g === c || x.id === c)));
      g.timer += dt;
      if (g.timer >= (plateCond ? 0.8 : 0)) {
        g.open = true; touchDyn(S); S.coopOpened++; T.coop++;
        o.need.forEach(c => { if (L.objs.some(x => x.t === 'plate' && x.g === c)) act.forEach(n => { if (L.objs.some(x => x.t === 'plate' && x.g === c && S.plates[oid(x)] === n)) S.contrib[n].plate++; }); });
        teamToast(R, T, o.t === 'bridge' ? '🌉 다리가 생겼어요!' : '🔓 창살이 열렸어요!', 'good');
        teamSfx(R, T, 'open');
      }
    } else g.timer = 0;
  }
  // 열쇠 상자
  if (S.key.st === 'locked') {
    const kr = keyReady(R, T);
    if (kr.ok) { S.key.st = 'free'; touchDyn(S); teamToast(R, T, '🗝️ 열쇠 상자가 열렸어요! 열쇠를 주워 출구 문으로!', 'good'); teamSfx(R, T, 'key'); }
  }
  // AI 친구
  tickAI(R, T, dt);
  // 상자 물리
  tickBoxes(R, T, dt);
  // 열쇠 줍기 · 문
  for (const n of act) {
    if (isAI(n)) continue;
    const p = S.players[n];
    if (S.key.st === 'free' && p.x < S.key.x + 12 && p.x + PW > S.key.x && p.y < S.key.y + 14 && p.y + PH > S.key.y) {
      S.key.st = 'held'; S.key.holder = n; touchDyn(S); S.contrib[n].key++; teamSfx(R, T, 'pick');
      teamToast(R, T, '🗝️ ' + accountName(R.cls, n) + ' 친구가 열쇠를 들었어요!');
    }
    const ex = L.exit;
    if (overlapTile(p, ex.x, ex.y, 2) || overlapTile(p, ex.x, ex.y - 1, 2)) {
      if (!S.door && S.key.st === 'held' && S.key.holder === n) { S.door = true; S.key.st = 'used'; S.key.holder = null; aiMembers(T).forEach(a => { S.escaped[a] = true; }); touchDyn(S); teamToast(R, T, '🚪 출구 문이 열렸어요! 모두 문으로 들어가요!', 'good'); teamSfx(R, T, 'door'); }
      else if (S.door && !S.escaped[n]) { S.escaped[n] = true; touchDyn(S); teamSfx(R, T, 'enter'); }
    }
    // 체크포인트
    L.checkpoints.forEach(c => { if (c.i > S.checkpoint && overlapTile(p, c.x, c.y)) { S.checkpoint = c.i; touchDyn(S); teamToast(R, T, '🚩 체크포인트!'); teamSfx(R, T, 'checkpoint'); } });
    // 간식
    L.foods.forEach(f => { if (!S.foods[f.i] && overlapTile(p, f.x, f.y)) { S.foods[f.i] = n; touchDyn(S); addScore(R, n, 2); T.score += 5; teamSfx(R, T, 'food'); } });
  }
  // 열쇠 든 친구가 끊기면 그 자리에 떨어뜨림
  if (S.key.st === 'held' && !act.includes(S.key.holder)) {
    const h = S.players[S.key.holder];
    S.key.st = 'free'; S.key.holder = null;
    if (h) { S.key.x = h.x; S.key.y = h.y; } touchDyn(S);
  }
  // 모두 탈출?
  const conn = connectedMembers(R, T);
  if (S.door && conn.length && conn.every(n => S.escaped[n])) clearStage(R, T, true);
  // 시간 제한(빠른 총복습)
  if ((R.mode === 'quick' || R.settings.regularLimit) && S.elapsed >= S.limit && !S.cleared) {
    if (R.mode === 'quick' && R.settings.quickAdvance) clearStage(R, T, false);
    else if (!S.timeWarned) { S.timeWarned = true; teamToast(R, T, '⏰ 제한 시간이 지났어요! 선생님 안내를 기다려요.'); }
  }
}
function gateBlocked(S, o) {
  // 창살이 닫힐 때 그 칸에 친구가 있으면 잠깐 더 열어 둠
  return Object.values(S.players).some(p => o.cells.some(c => overlapTile(p, c.x, c.y)));
}

function stepSeq(R, T, o, who) {
  const S = T.S, sq = S.seq[o.id]; if (!sq || sq.done) return;
  const w = sq.padWord[oid(o)];
  if (w === sq.idx) {
    sq.idx++; sq.timer = sq.idx === 1 ? 0 : sq.timer;
    if (sq.idx >= sq.words.length) { sq.done = true; teamToast(R, T, '✨ 문장 완성! "' + sq.words.join(' ') + '"', 'good'); addScore(R, who, 5); }
    else teamSfx(R, T, 'tick');
  } else if (w > sq.idx || w < sq.idx - 1) {
    if (sq.idx > 0) teamToast(R, T, '❌ 순서가 달라요. 처음부터 다시! (' + sq.words[sq.idx] + ' 차례였어요)');
    sq.idx = 0; sq.timer = 0; teamSfx(R, T, 'buzz');
  }
  touchDyn(S);
}
function stepChoice(R, T, o, who) {
  const S = T.S, ch = S.choice[o.id]; if (!ch) return;
  const i = ch.padOpt[oid(o)];
  if (i !== ch.ans) { personal(R, who, 'buzz', { text: '"' + ch.opts[i] + '" 발판은 정답이 아니에요.' }); logChoice(R, T, who, ch, false); }
  else { personal(R, who, 'ding', {}); logChoice(R, T, who, ch, true); }
}
function logChoice(R, T, n, ch, ok) {
  if (!n || n === 'box') return;
  logAnswer(R, n, { unit: T.S.unit || 0, type: 'choice', ok, tries: 1, ms: 0, stage: T.S.id, src: ch.prompt });
}

// 상자: 무거운 상자는 두 명이 같은 방향으로
function tickBoxes(R, T, dt) {
  const S = T.S; if (!S.boxes.length) return;
  const conn = connectedMembers(R, T).length + aiMembers(T).length;
  const t = now();
  for (const b of S.boxes) {
    // 밀기
    let dirSum = 0, count = 0, pushers = [];
    for (const [n, p] of Object.entries(S.players)) {
      if (!p.conn || S.escaped[n]) continue;
      if (p.pushBox === b.id && t - p.lastPush < 300 && p.push) {
        const adj = (p.push > 0 && Math.abs((p.x + PW) - b.x) < 5) || (p.push < 0 && Math.abs(p.x - (b.x + TS)) < 5);
        const vert = p.y + PH > b.y + 2 && p.y < b.y + TS;
        if (adj && vert) { dirSum += p.push; count++; pushers.push(n); }
      }
    }
    const need = b.heavy ? Math.min(2, Math.max(1, conn)) : 1;
    const dir = Math.sign(dirSum);
    const moving = count >= need && Math.abs(dirSum) === count ? dir : 0;
    if (moving) {
      const dx = moving * 44 * dt;
      if (!boxBlocked(S, b, b.x + dx, b.y)) { b.x += dx; pushers.forEach(n => { S.contrib[n].push += dt; }); if (t - (b.pushSoundAt || 0) >= 550) { b.pushSoundAt = t; pushers.forEach(n => personal(R, +n, 'sfx', 'push')); } }
    } else if (count > 0 && count < need && b.heavy && !b.warned) { b.warned = true; teamToast(R, T, '📦 무거운 상자예요! 친구와 같은 쪽에서 함께 밀어요.'); }
    if (moving !== b.moving) { b.moving = moving; }
    // 중력
    if (!boxBlocked(S, b, b.x, b.y + 1)) { b.vy = Math.min(400, b.vy + 1150 * dt); const ny = b.y + b.vy * dt; if (boxBlocked(S, b, b.x, ny)) { b.y = Math.floor((ny + TS) / TS) * TS - TS; b.vy = 0; } else b.y = ny; }
    else b.vy = 0;
    // 가시·떨어짐 → 제자리
    const tx = Math.floor((b.x + TS / 2) / TS), ty = Math.floor((b.y + TS + 1) / TS);
    if (b.y > S.L.H * TS + 40 || (S.L.tiles[ty] && S.L.tiles[ty][tx] === 6)) { b.x = b.hx; b.y = b.hy; b.vy = 0; teamToast(R, T, '📦 상자가 처음 자리로 돌아갔어요.'); }
  }
}
function solidForBox(S, tx, ty) {
  const L = S.L;
  if (tx < 0 || tx >= L.W) return true; if (ty < 0) return false; if (ty >= L.H) return false;
  const t = L.tiles[ty][tx];
  if (t >= 1 && t <= 5) return true; // 상자는 한쪽 발판 위에도 섬
  for (const o of L.objs) {
    if ((o.t === 'gate' && !S.gates[o.key].open) || (o.t === 'bridge' && S.gates[o.key].open)) if (o.cells.some(c => c.x === tx && c.y === ty)) return true;
  }
  return false;
}
function boxBlocked(S, b, x, y) {
  const x0 = Math.floor(x / TS), x1 = Math.floor((x + TS - 0.01) / TS), y0 = Math.floor(y / TS), y1 = Math.floor((y + TS - 0.01) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (solidForBox(S, tx, ty)) {
      const t = S.L.tiles[ty] && S.L.tiles[ty][tx];
      if (t === 5 && !(ty * TS >= b.y + TS - 0.5)) continue; // 한쪽 발판은 위에서만
      return true;
    }
  }
  for (const o of S.boxes) if (o !== b && x < o.x + TS && x + TS > o.x && y < o.y + TS && y + TS > o.y) return true;
  return false;
}

// ---------------- AI 친구 ----------------
// 사람 친구를 따라다니며, 사람이 장치를 쓰려고 할 때 도와줌(남은 발판·무거운 상자·색깔 문·밟는 동안 열리는 발판).
// 영어 수정 문제는 시간이 조금 지나면 스스로 풀어 열쇠 조건의 자기 몫을 채움. 열쇠는 들지 않고, 문이 열리면 먼저 들어감.
function aiGround(S, tx, fromY) {
  // tx 열에서 fromY 근처의 설 수 있는 칸(위아래 4칸 안) 찾기
  const L = S.L;
  const solid = (x, y) => { if (y >= L.H) return false; if (y < 0) return false; return solidForBox(S, x, y) || L.tiles[y][x] === 5; };
  const free = (x, y) => y >= 0 && y < L.H && !solidForBox(S, x, y) && L.tiles[y][x] !== 6;
  const ty0 = Math.floor(fromY / TS);
  for (let d = 0; d <= 4; d++) for (const y of [ty0 + d, ty0 - d]) {
    if (y < 0 || y >= L.H - 1) continue;
    const ts = L.tiles[y][tx];
    if (ts === 7 || ts === 8) return CQ.slopeSurface(ts, tx, y, tx * TS + 9) - PH - 0.01;
    if (free(tx, y) && solid(tx, y + 1) && L.tiles[y + 1][tx] !== 6) return (y + 1) * TS - PH - 0.01;
  }
  return null;
}
function tickAI(R, T, dt) {
  const S = T.S, L = S.L;
  const humans = connectedMembers(R, T).filter(n => !S.escaped[n]);
  const per = R.settings.keyPer || 1;
  aiMembers(T).forEach((n, k) => {
    const p = S.players[n]; if (!p || !p.ai || S.escaped[n]) return;
    const A = p.ai;
    // 영어 수정 자기 몫
    if ((S.qCount[n] || 0) < per && S.elapsed > A.solveAt && humans.length) {
      S.qCount[n] = (S.qCount[n] || 0) + 1; A.solveAt = S.elapsed + 15 + Math.random() * 15; touchDyn(S);
      teamToast(R, T, '🤖 ' + accountName(R.cls, n) + ' 친구가 영어 수정을 풀었어요.');
    }
    // 할 일 정하기 (0.4초마다)
    A.think -= dt;
    if (A.think <= 0) {
      A.think = 0.4; A.task = null; p.push = 0;
      const hp = humans.map(h => S.players[h]).filter(Boolean);
      const near = (o, r) => hp.some(q => Math.abs(q.x - o.x * TS) < r * TS && Math.abs(q.y - o.y * TS) < 5 * TS);
      const taken = new Set(aiMembers(T).filter(m => m !== n).map(m => S.players[m] && S.players[m].ai && S.players[m].ai.task && S.players[m].ai.task.key).filter(Boolean));
      // 1) 두 발판: 사람이 하나를 밟고 있으면 남은 발판으로
      for (const o of L.objs) {
        if (A.task) break;
        if (o.t !== 'plate' || S.solved[o.g]) continue;
        const grp = L.objs.filter(x => x.t === 'plate' && x.g === o.g);
        if (grp.length < 2) continue;
        const humanOn = grp.some(x => S.plates[x.uid] && !isAI(S.plates[x.uid]) && S.plates[x.uid] !== 'box');
        if ((humanOn || near(o, 4)) && (!S.plates[o.uid] || S.plates[o.uid] === n) && !taken.has(o.uid)) A.task = { key: o.uid, x: o.x * TS + 3, y: o.y };
      }
      // 2) 색깔 문: 사람이 한쪽 정답 발판에 있으면 다른 쪽 정답 발판으로
      if (!A.task) for (const [zid, ch] of Object.entries(S.choice)) {
        const pad0 = L.objs.find(o => o.t === 'choice' && o.id === zid && ch.padOpt[o.uid] === ch.ans);
        if (ch.on && !(pad0 && S.plates[pad0.uid] === n)) continue;
        const others = Object.entries(S.choice).filter(([z]) => z !== zid);
        if (!others.length || !others.some(([, c2]) => c2.on)) continue;
        const pad = L.objs.find(o => o.t === 'choice' && o.id === zid && ch.padOpt[o.uid] === ch.ans);
        if (pad && !taken.has(pad.uid)) { A.task = { key: pad.uid, x: pad.x * TS + 3, y: pad.y }; break; }
      }
      // 3) 밟는 동안 열리는 창살: 사람이 창살 가까이 있으면 사람 쪽 발판을 밟아 줌
      if (!A.task) for (const g of L.objs.filter(o => o.t === 'gate' && o.hold)) {
        const gx = g.cells[0].x * TS;
        const waiting = hp.filter(q => Math.abs(q.x - gx) < 7 * TS);
        if (!waiting.length) continue;
        const side = Math.sign(waiting[0].x - gx) || -1;
        const pl = L.objs.filter(o => o.t === 'hold' && g.need.includes(o.g) && Math.sign(o.x * TS - gx) === side).sort((a, b) => Math.abs(a.x * TS - gx) - Math.abs(b.x * TS - gx))[0];
        if (pl && !taken.has(pl.uid)) { A.task = { key: pl.uid, x: pl.x * TS + 3, y: pl.y }; break; }
      }
      // 4) 무거운 상자: 사람이 밀고 있으면 같은 쪽에서 함께 밀기
      if (!A.task) for (const b of S.boxes) {
        if (!b.heavy) continue;
        const pusher = hp.find(q => q.pushBox === b.id && q.push && now() - q.lastPush < 400);
        if (pusher) { A.task = { key: 'box' + b.id, push: pusher.push, box: b }; break; }
      }
    }
    // 움직이기
    let tx, ty;
    if (A.task && A.task.box) {
      const b = A.task.box, dir = A.task.push;
      tx = dir > 0 ? b.x - PW - 0.5 : b.x + TS + 0.5; ty = b.y + TS - PH - 0.01;
      if (Math.abs(p.x - tx) < 3) { p.push = dir; p.pushBox = b.id; p.lastPush = now(); }
    } else if (A.task) { tx = A.task.x; ty = (A.task.y + 1) * TS - PH - 0.01; }
    else {
      // 사람 친구 따라가기 (가장 앞선 친구 조금 뒤)
      const hp = humans.map(h => S.players[h]).filter(Boolean);
      if (!hp.length) return;
      const lead = hp.reduce((a, b) => (b.x > a.x ? b : a));
      tx = lead.x - 16 - k * 14; ty = lead.y;
      if (Math.abs(p.x - tx) < 10 && Math.abs(p.y - ty) < 30) { p.vx = 0; p.a = 0; return; }
    }
    const dx = tx - p.x;
    const step = Math.sign(dx) * Math.min(Math.abs(dx), 88 * dt);
    const nx = p.x + step;
    const g = aiGround(S, Math.floor((nx + PW / 2) / TS), p.y);
    const far = Math.abs(dx) > 14 * TS || Math.abs(ty - p.y) > 3 * TS;
    if (g == null || far) {
      // 길이 끊기면 목표 근처로 순간 이동(빛 효과)
      const g2 = aiGround(S, Math.floor((tx + PW / 2) / TS), ty);
      if (g2 != null) { p.x = tx; p.y = g2; }
      p.vx = 0; p.a = 2;
    } else {
      p.vy = g < p.y - 2 ? -200 : 0;
      p.y = p.y + (g - p.y) * Math.min(1, dt * 12);
      p.x = nx; p.vx = step / dt; p.f = Math.sign(dx) || p.f;
      p.a = Math.abs(p.y - g) > 2 ? (g < p.y ? 2 : 3) : (p.push ? 4 : (Math.abs(step) > 0.2 ? 1 : 0));
    }
  });
}

function clearStage(R, T, success) {
  const S = T.S; if (!S || S.cleared) return;
  S.cleared = true;
  const conn = connectedMembers(R, T);
  const allIn = success && T.members.filter(n => !isAI(n)).every(n => S.escaped[n]);
  let teamPts = 0;
  if (success) { teamPts += 100; if (allIn) teamPts += 30; teamPts += S.coopOpened * 10; if (R.mode === 'quick') teamPts += Math.max(0, Math.round((S.limit - S.elapsed) / 4)); }
  T.score += teamPts;
  const res = { stage: S.id, success, time: Math.round(S.elapsed), teamPts, coop: S.coopOpened, q: { ...S.qCount }, escaped: Object.keys(S.escaped).filter(n => !isAI(+n)).length, members: T.members.filter(n => !isAI(n)).length };
  T.results.push(res);
  const D = store.get();
  (D.teamLogs[R.cls] = D.teamLogs[R.cls] || []).push({ ts: now(), team: T.name, members: T.members.slice(), mode: R.mode, ...res });
  if (D.teamLogs[R.cls].length > 2000) D.teamLogs[R.cls].splice(0, 500);
  T.members.filter(n => !isAI(n)).forEach(n => {
    const rec = studentRec(R.cls, n);
    rec.contrib = rec.contrib || { plate: 0, key: 0, push: 0, signal: 0 };
    const c = S.contrib[n] || {};
    rec.contrib.plate += c.plate || 0; rec.contrib.key += c.key || 0; rec.contrib.push += Math.round(c.push || 0); rec.contrib.signal += c.signal || 0;
    if (success && S.escaped[n]) rec.clears = (rec.clears || 0) + 1;
  });
  store.save();
  T.phase = 'result'; T.resultUntil = now() + 8000;
  const last = T.idx >= T.list.length - 1;
  T.members.forEach(n => personal(R, n, 'cleared', { success, res, teamScore: T.score, last, next: last ? null : T.list[T.idx + 1], myScore: studentRec(R.cls, n).score || 0 }));
  if (last) { T.phase = 'done'; }
  teacherPush(R);
}

// ---------------- 점수·기록 ----------------
function studentRec(cls, num) {
  const D = store.get();
  const c = D.records[cls] = D.records[cls] || {};
  return c[num] = c[num] || { score: 0, answers: [], contrib: { plate: 0, key: 0, push: 0, signal: 0 }, clears: 0 };
}
function addScore(R, n, pts) { if (!n || n === 'box') return; const r = studentRec(R.cls, n); r.score = (r.score || 0) + pts; store.save(); }
function logAnswer(R, n, a) {
  const r = studentRec(R.cls, n);
  r.answers.push(Object.assign({ ts: now() }, a));
  if (r.answers.length > 800) r.answers.splice(0, 200);
  store.save();
}

// ---------------- 소켓 도우미 ----------------
function sockOf(R, n) { const o = R.online.get(n); return o && o.sid ? io.sockets.sockets.get(o.sid) : null; }
function personal(R, n, ev, data) { const s = sockOf(R, n); if (s) s.emit(ev, data); }
function teamEmit(R, T, ev, data) { T.members.forEach(n => personal(R, n, ev, data)); }
function teamToast(R, T, text, kind) { teamEmit(R, T, 'toast', { text, kind: kind || '' }); }
function teamSfx(R, T, s) { teamEmit(R, T, 'sfx', s); }

function dynOf(R, T) {
  const S = T.S;
  const kr = keyReady(R, T);
  return {
    v: S.dynVer, gates: Object.fromEntries(Object.entries(S.gates).map(([k, g]) => [k, g.open ? 1 : 0])),
    plates: Object.keys(S.plates), levers: S.levers,
    seq: Object.fromEntries(Object.entries(S.seq).map(([k, v]) => [k, { idx: v.idx, done: v.done, t: Math.max(0, 30 - Math.round(v.timer)) }])),
    choice: Object.fromEntries(Object.entries(S.choice).map(([k, v]) => [k, v.on ? 1 : 0])),
    code: Object.fromEntries(Object.entries(S.code).map(([k, v]) => [k, v.solved ? 1 : 0])),
    solved: S.solved, crown: S.crown,
    key: { st: S.key.st, x: S.key.x, y: S.key.y, h: S.key.holder },
    door: S.door, esc: Object.keys(S.escaped).map(Number), cp: S.checkpoint, foods: Object.keys(S.foods).map(Number),
    q: S.qCount, kr: { total: kr.total, need: kr.need, each: kr.each, cage: kr.cage, per: R.settings.keyPer },
    conn: connectedMembers(R, T).concat(aiMembers(T)), assist: connectedMembers(R, T).length <= 1
  };
}

// ---------------- 문제 ----------------
function issueQuestion(R, T, n, src) {
  const S = T.S; if (!S) return null;
  let q, kind = 'mix', unit = S.unit || 7 + Math.floor(Math.random() * 6);
  if (src.kind === 'crystal') { kind = 'mix'; }
  else if (src.kind === 'term') {
    const o = S.L.objs.find(x => x.t === 'term' && oid(x) === src.oid);
    if (!o) return null;
    if (o.kind === 'code') {
      const c = S.code[o.id]; if (c.solved) return null;
      q = { pub: Object.assign({}, c.q.pub, { opts: BANK.shuffle(c.q.pub.opts) }), ans: c.q.ans, meta: c.q.meta };
      src.devId = o.id; src.devKind = 'code';
    } else if (o.kind === 'crown') {
      if (S.crown[n]) return null;
      q = BANK.makeQuestion(unit, 'crown'); src.devId = o.id; src.devKind = 'crown';
    } else {
      if (S.solved[o.id]) return null;
      kind = o.kind; src.devId = o.id; src.devKind = o.kind;
      q = BANK.makeQuestion(unit, kind === 'talk' ? 'talk' : kind, kind === 'order' ? {} : null);
    }
  }
  if (!q) q = BANK.makeQuestion(unit, kind);
  const qid = rid(6);
  S.pend[n] = { qid, q, src, tries: 0, t0: now(), hint: 0 };
  return { qid, pub: q.pub, src: src.kind, dev: src.devKind || null, hints: S.hints[n] };
}

// ---------------- 교사 화면 ----------------
function overview(R) {
  return {
    cls: R.cls, label: clsLabel(R.cls), mode: R.mode, status: R.status, settings: R.settings,
    online: [...R.online.entries()].map(([n, o]) => ({ num: n, name: accountName(R.cls, n), conn: !!o.sid, team: R.teamOf[n] || 0, wait: R.waiting.some(e => e.n === n) })).sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    kicked: [...R.kicked].map(n => ({ num: n, name: accountName(R.cls, n) })), waiting: waitInfo(R),
    teams: R.teams.map(T => {
      const S = T.S;
      return {
        id: T.id, name: T.name, members: T.members, names: Object.fromEntries(T.members.map(n => [n, accountName(R.cls, n)])), phase: T.phase, idx: T.idx, total: T.list.length, stage: S ? S.id : null, score: T.score, coop: T.coop,
        elapsed: S ? Math.round(S.elapsed) : 0, limit: S ? S.limit : 0, key: S ? S.key.st : '-', door: S ? S.door : false,
        q: S ? S.qCount : {}, esc: S ? Object.keys(S.escaped).length : 0, conn: connectedMembers(R, T).length, results: T.results.slice(-20)
      };
    }),
    qbank: { source: QSRC.status.source, at: QSRC.status.at, error: QSRC.status.error }, accounts: Object.keys(store.get().accounts[R.cls] || {}).length, ai: R.teams.reduce((a, t) => a + aiMembers(t).length, 0), firebase: store.usingFirebase
  };
}
function teacherPush(R) { io.to('t:' + R.cls).emit('tc:overview', overview(R)); }

function startGame(R) {
  if (!R.teams.length) autoTeams(R);
  else {
    if (R.settings.autoJoin !== false) [...R.online.entries()].filter(([n, o]) => o.sid && !R.teamOf[n]).forEach(([n]) => lobbyPlace(R, n));
    fillAI(R);
  }
  R.waiting = [];
  R.status = 'playing'; R.startedAt = now();
  R.teams.forEach(T => { T.list = stageList(R); T.idx = 0; T.score = 0; T.coop = 0; T.results = []; if (T.members.length) startStage(R, T, 0); });
  io.to('c:' + R.cls).emit('room', roomPub(R));
  teacherPush(R);
}
function roomPub(R) { return { status: R.status, mode: R.mode, label: clsLabel(R.cls) }; }

// ---------------- 연결 ----------------
io.on('connection', sock => {
  sock.data = {};

  // ===== 학생 계정 =====
  sock.on('classes', cb => typeof cb === 'function' && cb(CLASSES.map(c => ({ id: c, label: clsLabel(c) }))));
  sock.on('acct:nick', (d, cb) => {
    if (typeof cb !== 'function') return;
    const cls = String(d && d.cls);
    const nick = String((d && d.nick) || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
    if (!CLASSES.includes(cls)) return cb({ err: '반을 골라 주세요.' });
    if (nick.length < 1) return cb({ err: '별명을 써 주세요.' });
    const R = room(cls);
    const id = nickId(cls, nick);
    if (R.kicked.has(id)) return cb({ err: '선생님이 내보낸 별명이에요. 선생님께 말씀드려 주세요.' });
    const o = R.online.get(id);
    const mine = d.token && (getSession(d.token) || {}).num === id;
    if (o && o.sid && !mine && io.sockets.sockets.get(o.sid)) return cb({ err: '"' + nick + '" 별명은 지금 다른 친구가 쓰고 있어요. 다른 별명을 써 주세요.' });
    cb({ ok: true, token: newSession(cls, id), name: nick });
  });
  sock.on('join', (d, cb) => {
    const s = getSession(d && d.token);
    if (!s) return typeof cb === 'function' && cb({ err: 'login' });
    const R = room(s.cls);
    if (R.kicked.has(s.num)) { sessions.delete(d.token); return typeof cb === 'function' && cb({ err: 'login' }); }
    // 같은 번호로 다른 기기 접속 → 이전 기기 내보냄
    const prev = R.online.get(s.num);
    if (prev && prev.sid && prev.sid !== sock.id) { const ps = io.sockets.sockets.get(prev.sid); if (ps) { ps.emit('kicked', '다른 기기에서 같은 별명으로 들어와서 연결을 끊었어요.'); ps.data = {}; ps.disconnect(true); } }
    sock.data = { cls: s.cls, num: s.num, role: 'student' };
    R.online.set(s.num, { sid: sock.id, at: now() });
    sock.join('c:' + s.cls);
    assignOnJoin(R, s.num);
    const T = R.teams.find(t => t.id === R.teamOf[s.num]);
    if (typeof cb === 'function') cb({ ok: true, cls: s.cls, label: clsLabel(s.cls), num: s.num, name: accountName(s.cls, s.num), room: roomPub(R), team: T ? { id: T.id, name: T.name } : null });
    if (!T && R.waiting.some(e => e.n === s.num)) personal(R, s.num, 'wait', waitInfo(R));
    if (T && T.S && T.phase !== 'idle') {
      const p = T.S.players[s.num];
      if (p) { p.conn = true; spawnPlayer(T.S, s.num); }
      touchDyn(T.S);
      if (T.phase === 'play') sendStage(R, T, s.num);
      else if (T.phase === 'result' || T.phase === 'done') personal(R, s.num, 'cleared', { success: true, res: T.results[T.results.length - 1], teamScore: T.score, last: T.phase === 'done', next: T.phase === 'done' ? null : T.list[T.idx + 1], myScore: studentRec(R.cls, s.num).score || 0, rejoin: true });
    }
    teacherPush(R);
  });

  // ===== 게임 중 =====
  function ctx() {
    const { cls, num, role } = sock.data; if (role !== 'student') return null;
    const R = rooms[cls]; if (!R) return null;
    const T = R.teams.find(t => t.id === R.teamOf[num]); if (!T || !T.S) return null;
    return { R, T, S: T.S, n: num };
  }
  sock.on('pos', d => {
    const c = ctx(); if (!c || c.T.phase !== 'play' || !Array.isArray(d)) return;
    const p = c.S.players[c.n]; if (!p) return;
    const [x, y, vx, vy, f, a, push, pushBox] = d;
    if (!isFinite(x) || !isFinite(y)) return;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.f = f; p.a = a; p.conn = true;
    if (push) { p.push = push; p.pushBox = pushBox; p.lastPush = now(); } else p.push = 0;
  });
  sock.on('act', d => {
    const c = ctx(); if (!c || c.T.phase !== 'play' || !d) return;
    const { R, T, S, n } = c;
    const p = S.players[n];
    if (d.type === 'lever') {
      const o = S.L.objs.find(x => x.t === 'lever' && oid(x) === d.oid);
      if (!o || !overlapTile(p, o.x, o.y, 10)) return;
      const k = o.uid; S.levers[k] = !S.levers[k]; touchDyn(S); teamSfx(R, T, 'lever');
    } else if (d.type === 'give') {
      if (S.key.st !== 'held' || S.key.holder !== n) return;
      let best = null, bd = 1e9;
      for (const m of activePlayers(R, T)) {
        if (m === n || isAI(m)) continue; const q = S.players[m];
        const dx = Math.abs(q.x - p.x), dy = Math.abs(q.y - p.y);
        if (dx < 28 && dy < 46 && dx + dy < bd) { bd = dx + dy; best = m; }
      }
      if (best != null) { S.key.holder = best; S.contrib[n].key++; touchDyn(S); teamSfx(R, T, 'pick'); teamToast(R, T, '🤝 ' + accountName(R.cls, n) + ' → ' + accountName(R.cls, best) + ' 열쇠 전달!'); }
      else personal(R, n, 'toast', { text: '열쇠를 받을 친구가 가까이 있어야 해요.' });
    } else if (d.type === 'respawn') {
      spawnPlayer(S, n); personal(R, n, 'tp', { x: S.players[n].x, y: S.players[n].y });
    }
  });
  sock.on('signal', id => {
    const c = ctx(); if (!c || !c.R.settings.signals) return;
    const sig = CQ.SIGNALS.find(s => s.id === id); if (!sig) return;
    const t = now(); if (t - (sock.data.lastSig || 0) < 1200) return; sock.data.lastSig = t;
    c.S.contrib[c.n].signal++;
    teamEmit(c.R, c.T, 'signal', { from: c.n, id });
  });
  sock.on('q:req', (d, cb) => {
    const c = ctx(); if (typeof cb !== 'function') return; if (!c || c.T.phase !== 'play') return cb({ err: 'no' });
    const r = issueQuestion(c.R, c.T, c.n, { kind: d && d.kind === 'term' ? 'term' : 'crystal', oid: d && d.oid });
    if (!r) return cb({ err: '이미 풀린 장치예요.' });
    cb(r);
  });
  sock.on('q:hint', (d, cb) => {
    const c = ctx(); if (!c || typeof cb !== 'function') return;
    const P = c.S.pend[c.n]; if (!P || P.qid !== (d && d.qid)) return cb({ err: 'no' });
    if (P.src.devKind === 'code') return cb({ err: '공동 암호는 친구 단서가 힌트예요!' });
    if (c.S.hints[c.n] <= 0) return cb({ err: '이 스테이지의 힌트를 다 썼어요.' });
    if (P.hint >= 1) return cb({ err: '이 문제는 이미 힌트를 봤어요.' });
    c.S.hints[c.n]--; P.hint++;
    cb(Object.assign({ left: c.S.hints[c.n] }, BANK.hintFor(P.q)));
  });
  sock.on('q:ans', (d, cb) => {
    const c = ctx(); if (!c || typeof cb !== 'function') return;
    const { R, T, S, n } = c;
    const P = S.pend[n]; if (!P || P.qid !== (d && d.qid)) return cb({ err: 'no' });
    P.tries++;
    const ok = BANK.check(P.q, d.answer);
    const ms = now() - P.t0;
    const meta = P.q.meta;
    logAnswer(R, n, { unit: meta.unit, type: meta.type, sub: meta.sub, ok, tries: P.tries, ms, stage: S.id, src: meta.src, hint: P.hint });
    if (ok) {
      delete S.pend[n];
      let pts = P.tries === 1 ? 10 : 5; if (P.hint) pts -= 2;
      if (P.src.kind === 'crystal') { S.qCount[n] = (S.qCount[n] || 0) + 1; }
      else if (P.src.devKind === 'code') { S.code[P.src.devId].solved = true; S.solved[P.src.devId] = true; pts += 5; teamToast(R, T, '🔐 공동 암호 성공! 정답: ' + P.q.ans, 'good'); }
      else if (P.src.devKind === 'crown') { S.crown[n] = true; pts += 5; teamToast(R, T, '👑 ' + accountName(R.cls, n) + ' 왕관 문제 성공!', 'good'); }
      else { S.solved[P.src.devId] = true; pts += 5; }
      addScore(R, n, pts); touchDyn(S);
      cb({ ok: true, pts, answer: P.q.ans });
    } else {
      // 두 번 틀리면 정답을 보여 주고 새 문제로 다시 도전
      const reveal = P.tries >= 2;
      if (reveal) delete S.pend[n];
      cb({ ok: false, reveal, answer: reveal ? P.q.ans : null });
    }
  });
  sock.on('q:close', () => { const c = ctx(); if (c) delete c.S.pend[c.n]; });

  // ===== 교사 =====
  sock.on('tc:login', (d, cb) => {
    if (typeof cb !== 'function') return;
    if (d && d.token && teacherOk(d.token)) { sock.data.teacher = true; return cb({ ok: true, token: d.token, classes: CLASSES.map(c => ({ id: c, label: clsLabel(c) })) }); }
    sock.data.tfail = sock.data.tfail || 0;
    if (sock.data.tfail > 6) return cb({ err: '잠시 뒤 다시 해 주세요.' });
    if (!checkTeacher(d && d.pw)) { sock.data.tfail++; return cb({ err: '비밀번호가 맞지 않아요.' }); }
    const t = rid(16); teacherTokens.set(t, now() + 12 * 3600e3); sock.data.teacher = true;
    cb({ ok: true, token: t, classes: CLASSES.map(c => ({ id: c, label: clsLabel(c) })) });
  });
  function tcRoom(d) { if (!sock.data.teacher) return null; const cls = d && d.cls; if (!CLASSES.includes(cls)) return null; return room(cls); }
  sock.on('tc:join', (d, cb) => {
    const R = tcRoom(d); if (!R) return;
    [...sock.rooms].filter(r => r.startsWith('t:') || r.startsWith('w:')).forEach(r => sock.leave(r));
    sock.join('t:' + R.cls); sock.data.tcls = R.cls;
    if (typeof cb === 'function') cb(overview(R));
  });
  sock.on('tc:cmd', (d, cb) => {
    const R = tcRoom(d); if (!R) return;
    const reply = x => typeof cb === 'function' && cb(x || { ok: true });
    const c = d.cmd;
    if (c === 'mode') { if (R.status === 'playing') return reply({ err: '게임 중에는 바꿀 수 없어요.' }); R.mode = d.mode === 'quick' ? 'quick' : 'regular'; }
    else if (c === 'settings') {
      const s = d.settings || {};
      if (s.aiFill != null) { R.settings.aiFill = !!s.aiFill; if (R.status !== 'playing') fillAI(R); }
      if (Array.isArray(s.units)) { const u = s.units.map(Number).filter(x => x >= 7 && x <= 12); if (u.length) R.settings.units = u; }
      if (s.hints != null) R.settings.hints = Math.max(0, Math.min(9, +s.hints));
      if (s.keyPer != null) R.settings.keyPer = Math.max(1, Math.min(3, +s.keyPer));
      if (s.timeScale != null) R.settings.timeScale = Math.max(0.5, Math.min(2, +s.timeScale));
      if (s.quickAdvance != null) R.settings.quickAdvance = !!s.quickAdvance;
      if (s.regularLimit != null) R.settings.regularLimit = !!s.regularLimit;
      if (s.signals != null) R.settings.signals = !!s.signals;
      if (s.dark != null) R.settings.dark = !!s.dark;
      if (s.withFinal != null) R.settings.withFinal = !!s.withFinal;
      if (s.autoJoin != null) R.settings.autoJoin = !!s.autoJoin;
      if (s.lateMin != null) { R.settings.lateMin = Math.max(1, Math.min(6, +s.lateMin || 3)); tryLate(R); }
      if (s.lateWait != null) R.settings.lateWait = Math.max(0, Math.min(600, +s.lateWait || 0));
      R.teams.forEach(T => { if (T.S) T.S.hints && Object.keys(T.S.hints).forEach(n => { T.S.hints[n] = Math.max(T.S.hints[n], 0); }); });
    }
    else if (c === 'autoteams') { if (R.status === 'playing') return reply({ err: '게임을 마친 뒤 다시 편성해 주세요.' }); autoTeams(R); R.manual = false; R.teams.forEach(T => T.members.forEach(n => personal(R, n, 'team', { id: T.id, name: T.name }))); }
    else if (c === 'move') {
      const n = +d.num, to = +d.team;
      if (isAI(n)) return reply({ err: 'AI 친구는 옮길 수 없어요.' });
      R.waiting = R.waiting.filter(e => e.n !== n);
      const live = R.status === 'playing' || R.status === 'paused';
      let dest = R.teams.find(t => t.id === to);
      if (dest && humansOf(dest).length >= 8 && !dest.members.includes(n)) return reply({ err: '한 팀은 8명까지예요.' });
      const from = R.teams.find(t => t.members.includes(n));
      if (from && from === dest) return reply();
      removeFromTeam(R, n);
      if (!dest && to > 0) { dest = newTeam(R, to); R.teams.push(dest); R.teams.sort((a, b) => a.id - b.id); }
      if (live) {
        if (dest) placeLive(R, n, dest);
        else personal(R, n, 'wait', { count: 0, need: 0, manual: true });
      } else {
        R.manual = true;
        if (dest) { dest.members.push(n); R.teamOf[n] = dest.id; tellTeam(R, n); }
        else personal(R, n, 'wait', { count: 0, need: 0, manual: true });
        fillAI(R);
      }
    }
    else if (c === 'kick') {
      const n = +d.num; if (isAI(n) || !R.online.has(n) && !R.teamOf[n]) return reply({ err: '학생을 찾지 못했어요.' });
      const sk = sockOf(R, n);
      removeFromTeam(R, n);
      R.waiting = R.waiting.filter(e => e.n !== n);
      R.online.delete(n); R.kicked.add(n);
      for (const [t, v] of sessions) if (v.cls === R.cls && v.num === n) sessions.delete(t);
      if (sk) { sk.emit('kicked', '선생님이 게임에서 내보냈어요.'); sk.data = {}; sk.disconnect(true); }
      if (R.status !== 'playing' && R.status !== 'paused' && !R.manual) rebalance(R).forEach(m => tellTeam(R, m));
    }
    else if (c === 'unkick') { R.kicked.delete(+d.num); }
    else if (c === 'delTeam') { const r = deleteTeam(R, +d.team); if (r.err) return reply(r); teacherPush(R); return reply(r); }
    else if (c === 'assignNow') { const k = assignNow(R); teacherPush(R); return reply({ ok: true, count: k }); }
    else if (c === 'start') { startGame(R); }
    else if (c === 'pause') { if (R.status === 'playing') { R.status = 'paused'; io.to('c:' + R.cls).emit('room', roomPub(R)); } }
    else if (c === 'resume') { if (R.status === 'paused') { R.status = 'playing'; io.to('c:' + R.cls).emit('room', roomPub(R)); } }
    else if (c === 'end') {
      R.status = 'ended'; R.teams.forEach(T => { T.phase = 'done'; });
      io.to('c:' + R.cls).emit('room', roomPub(R));
      R.teams.forEach(T => teamEmit(R, T, 'final', finalOf(R, T)));
    }
    else if (c === 'lobby') { R.status = 'lobby'; R.waiting = []; R.teams.forEach(T => { T.S = null; T.phase = 'idle'; T.results = []; T.score = 0; }); io.to('c:' + R.cls).emit('room', roomPub(R)); }
    else if (c === 'restart' || c === 'next' || c === 'goto') {
      const targets = d.team ? R.teams.filter(t => t.id === +d.team) : R.teams;
      targets.forEach(T => {
        if (!T.list.length) T.list = stageList(R);
        let idx = T.idx;
        if (c === 'next') idx = Math.min(T.list.length - 1, T.idx + 1);
        if (c === 'goto') { const i = T.list.indexOf(d.stage); if (i >= 0) idx = i; }
        if (T.members.length) startStage(R, T, idx);
      });
      if (R.status !== 'playing') { R.status = 'playing'; io.to('c:' + R.cls).emit('room', roomPub(R)); }
    }
    else if (c === 'hint+') { R.teams.forEach(T => { if (T.S) Object.keys(T.S.hints).forEach(n => { T.S.hints[n]++; personal(R, +n, 'hints', T.S.hints[n]); }); }); }
    else if (c === 'time+') { R.teams.forEach(T => { if (T.S) { T.S.limit += 60; T.S.timeWarned = false; teamEmit(R, T, 'limit', T.S.limit); } }); }
    else if (c === 'announce') { io.to('c:' + R.cls).emit('toast', { text: '📢 선생님: ' + String(d.text || '').slice(0, 80), kind: 'teacher' }); }
    else if (c === 'qbank') { return QSRC.refresh().then(st => { teacherPush(R); reply({ ok: true, source: st.source, units: st.units, error: st.error }); }); }
    else if (c === 'records') return reply({ ok: true, rows: recordRows(R.cls), teams: (store.get().teamLogs[R.cls] || []).slice(-300) });
    else if (c === 'clearRecords') { const D = store.get(); D.records[R.cls] = {}; D.teamLogs[R.cls] = []; const on = new Set(R.online.keys()); Object.keys(D.accounts[R.cls] || {}).forEach(id => { if (!on.has(+id)) delete D.accounts[R.cls][id]; }); store.save(); }
    else if (c === 'watch') {
      [...sock.rooms].filter(r => r.startsWith('w:')).forEach(r => sock.leave(r));
      if (d.team) sock.join('w:' + R.cls + ':' + d.team);
    }
    teacherPush(R); reply();
  });

  // ===== TV =====
  sock.on('tv:join', (d, cb) => {
    const cls = d && d.cls; if (!CLASSES.includes(cls)) return;
    if (!(d.token && teacherOk(d.token))) return typeof cb === 'function' && cb({ err: 'teacher' });
    sock.join('tv:' + cls); sock.data.tv = cls;
    if (typeof cb === 'function') cb(overview(room(cls)));
  });

  sock.on('disconnect', () => {
    const { cls, num, role } = sock.data || {};
    if (role !== 'student') return;
    const R = rooms[cls]; if (!R) return;
    const o = R.online.get(num);
    if (o && o.sid === sock.id) {
      o.sid = null;
      const T = R.teams.find(t => t.id === R.teamOf[num]);
      if (T && T.S && T.S.players[num]) { T.S.players[num].conn = false; delete T.S.pend[num]; touchDyn(T.S); teamToast(R, T, '📴 ' + accountName(cls, num) + ' 친구 연결이 끊겼어요. 남은 친구끼리도 풀 수 있게 장치가 도와줘요.'); }
      R.waiting = R.waiting.filter(e => e.n !== num);
      if (R.status === 'lobby' || R.status === 'ended') setTimeout(() => {
        const oo = R.online.get(num);
        if (!oo || oo.sid || (R.status !== 'lobby' && R.status !== 'ended')) return;
        if (R.teamOf[num] && R.settings.autoJoin !== false && R.status === 'lobby') { removeFromTeam(R, num); if (!R.manual) rebalance(R).forEach(m => tellTeam(R, m)); }
        if (!R.teamOf[num]) R.online.delete(num);
        teacherPush(R);
      }, 60000);
      teacherPush(R);
    }
  });
});

function makeCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[crypto.randomInt(A.length)]; return s; }

function finalOf(R, T) {
  return { team: T.name, score: T.score, results: T.results, ranking: R.teams.map(t => ({ name: t.name, score: t.score, clears: t.results.filter(r => r.success).length })).sort((a, b) => b.score - a.score) };
}

function recordRows(cls) {
  const D = store.get(); const recs = D.records[cls] || {}; const acc = D.accounts[cls] || {};
  const nums = [...new Set([...Object.keys(recs), ...Object.keys(acc)].map(Number))].sort((a, b) => a - b);
  return nums.map(n => {
    const r = recs[n] || { answers: [], score: 0, contrib: {} };
    if (!r.answers || (!r.answers.length && !r.score)) { if (!acc[n]) return null; }
    const A = r.answers || [];
    const ok = A.filter(a => a.ok).length;
    const byUnit = {}; [7, 8, 9, 10, 11, 12].forEach(u => { const x = A.filter(a => a.unit === u); byUnit[u] = x.length ? Math.round(100 * x.filter(a => a.ok).length / x.length) : null; });
    const wrongType = {}; A.filter(a => !a.ok).forEach(a => { const t = BANK.KO_TYPE[a.sub || a.type] || a.type; wrongType[t] = (wrongType[t] || 0) + 1; });
    const firstTry = A.filter(a => a.ok && a.tries === 1).length;
    const ms = A.filter(a => a.ms > 0);
    return {
      num: n, name: acc[n] ? (acc[n].name || '') : '', registered: !!acc[n], total: A.length, ok, rate: A.length ? Math.round(100 * ok / A.length) : null,
      firstTry, avgSec: ms.length ? Math.round(ms.reduce((s, a) => s + a.ms, 0) / ms.length / 100) / 10 : null,
      byUnit, wrongType, score: r.score || 0, contrib: r.contrib || {}, clears: r.clears || 0,
      recentWrong: A.filter(a => !a.ok).slice(-5).map(a => a.src)
    };
  }).filter(Boolean).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));
}

app.get('/api/records.csv', (req, res) => {
  const t = req.query.token, cls = req.query.cls;
  if (!teacherOk(t) || !CLASSES.includes(cls)) return res.status(403).send('forbidden');
  const rows = recordRows(cls);
  const head = ['별명', '(내부 번호)', '푼 문제', '정답', '정답률(%)', '첫 시도 정답', '평균 시간(초)', '7단원(%)', '8단원(%)', '9단원(%)', '10단원(%)', '11단원(%)', '12단원(%)', '자주 틀린 유형', '개인 점수', '탈출 횟수', '발판 협동', '열쇠 전달', '상자 밀기(초)', '신호'];
  const lines = [head.join(',')];
  rows.forEach(r => {
    const wt = Object.entries(r.wrongType).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' / ');
    lines.push([r.name, r.num, r.total, r.ok, r.rate ?? '', r.firstTry, r.avgSec ?? '', ...[7, 8, 9, 10, 11, 12].map(u => r.byUnit[u] ?? ''), wt, r.score, r.clears, r.contrib.plate || 0, r.contrib.key || 0, r.contrib.push || 0, r.contrib.signal || 0].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','));
  });
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', 'attachment; filename*=UTF-8\'\'' + encodeURIComponent('꼬마왕관원정대_' + cls + '_학습기록.csv'));
  res.send('﻿' + lines.join('\r\n'));
});
app.get('/api/backup', (req, res) => {
  if (!teacherOk(req.query.token)) return res.status(403).send('forbidden');
  res.setHeader('content-type', 'application/json');
  res.setHeader('content-disposition', 'attachment; filename="crownquest-backup.json"');
  res.send(JSON.stringify(store.get()));
});
app.post('/api/restore', (req, res) => {
  if (!teacherOk(req.query.token)) return res.status(403).send('forbidden');
  const b = req.body; if (!b || typeof b !== 'object' || !b.accounts) return res.status(400).json({ err: '백업 파일이 아니에요.' });
  store.replace(b); res.json({ ok: true });
});

// ---------------- 반복 ----------------
let lastTick = now(), tickN = 0;
setInterval(() => { Object.values(rooms).forEach(lateFallback); }, 3000);
setInterval(() => {
  const t = now(); const dt = Math.min(0.1, (t - lastTick) / 1000); lastTick = t; tickN++;
  for (const R of Object.values(rooms)) {
    if (R.status !== 'playing') continue;
    for (const T of R.teams) {
      if (T.phase === 'play') tickTeam(R, T, dt);
      else if (T.phase === 'result' && t > T.resultUntil) { if (T.idx < T.list.length - 1) startStage(R, T, T.idx + 1); }
      const S = T.S; if (!S) continue;
      // 위치 스냅샷 (15Hz)
      if (tickN % 2 === 0) {
        const snap = { t: Math.round(S.elapsed * 10) / 10, p: Object.entries(S.players).map(([n, p]) => [+n, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.vx), Math.round(p.vy), p.f, p.a, p.c, p.conn ? 1 : 0]), b: S.boxes.map(b => [b.id, Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, b.moving]) };
        T.members.forEach(n => personal(R, n, 'snap', snap));
        io.to('w:' + R.cls + ':' + T.id).emit('snap', Object.assign({ team: T.id, s: S.id }, snap));
      }
      if (S.dynVer !== S.sentVer && tickN % 2 === 1) {
        S.sentVer = S.dynVer; const dy = dynOf(R, T);
        T.members.forEach(n => personal(R, n, 'dyn', dy));
        io.to('w:' + R.cls + ':' + T.id).emit('dyn', Object.assign({ team: T.id }, dy));
      }
    }
    // TV 갤러리 (5Hz)
    if (tickN % 6 === 0) {
      const g = R.teams.filter(T => T.S).map(T => ({ id: T.id, name: T.name, s: T.S.id, phase: T.phase, t: Math.round(T.S.elapsed), tt: Math.round(T.S.elapsed * 10) / 10, lim: T.S.limit, score: T.score, key: T.S.key.st, door: T.S.door, esc: Object.keys(T.S.escaped).map(Number), gates: Object.fromEntries(Object.entries(T.S.gates).map(([k, v]) => [k, v.open ? 1 : 0])), kx: T.S.key.x, ky: T.S.key.y, kh: T.S.key.holder, p: Object.entries(T.S.players).map(([n, p]) => [+n, Math.round(p.x), Math.round(p.y), p.f, p.c, p.conn ? 1 : 0]), b: T.S.boxes.map(b => [b.id, Math.round(b.x), Math.round(b.y)]), names: Object.fromEntries(T.members.map(n => [n, accountName(R.cls, n)])), idx: T.idx, total: T.list.length }));
      io.to('tv:' + R.cls).emit('gallery', { mode: R.mode, status: R.status, teams: g });
    }
  }
  if (tickN % 30 === 0) for (const R of Object.values(rooms)) if (R.status === 'playing' || R.status === 'paused') teacherPush(R);
}, 1000 / 30);

Promise.all([store.load(), QSRC.refresh()]).then(() => {
  server.listen(PORT, () => console.log('ENGLISH CROWN QUEST on :' + PORT + (store.usingFirebase ? ' (Firebase 저장)' : ' (파일 저장)')));
});
process.on('SIGTERM', async () => { await store.flush(); process.exit(0); });
module.exports = { app, server, rooms };
