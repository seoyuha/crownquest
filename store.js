// 저장소: 계정·등록 코드·학습 기록·팀 기록
// 기본은 data/store.json 파일. FIREBASE_DB_URL(+FIREBASE_SECRET)이 있으면 Firebase Realtime Database에도 저장해
// Render 무료 서버가 다시 시작돼도 계정과 기록이 남게 함.
'use strict';
const fs = require('fs');
const path = require('path');

const FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'store.json');
const FB_URL = (process.env.FIREBASE_DB_URL || '').replace(/\/$/, '');
const FB_SECRET = process.env.FIREBASE_SECRET || '';
const FB_PATH = process.env.FIREBASE_PATH || 'crownquest';

const blank = () => ({ accounts: {}, regCodes: {}, records: {}, teamLogs: {}, meta: { created: Date.now() } });
let data = blank();
let dirty = false, saving = false;

function fbUrl() { return FB_URL + '/' + FB_PATH + '.json' + (FB_SECRET ? '?auth=' + encodeURIComponent(FB_SECRET) : ''); }

async function load() {
  try {
    if (fs.existsSync(FILE)) data = Object.assign(blank(), JSON.parse(fs.readFileSync(FILE, 'utf8')));
  } catch (e) { console.error('store load', e.message); }
  if (FB_URL) {
    try {
      const r = await fetch(fbUrl());
      if (r.ok) { const j = await r.json(); if (j && j.accounts) { data = Object.assign(blank(), j); console.log('store: Firebase에서 불러옴'); } }
    } catch (e) { console.error('firebase load', e.message); }
  }
  return data;
}

function save() { dirty = true; }
async function flush() {
  if (!dirty || saving) return;
  saving = true; dirty = false;
  const json = JSON.stringify(data);
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE + '.tmp', json); fs.renameSync(FILE + '.tmp', FILE);
  } catch (e) { console.error('store save', e.message); }
  if (FB_URL) {
    try { await fetch(fbUrl(), { method: 'PUT', body: json, headers: { 'content-type': 'application/json' } }); }
    catch (e) { console.error('firebase save', e.message); dirty = true; }
  }
  saving = false;
}
setInterval(flush, 3000).unref();

function get() { return data; }
function replace(obj) { data = Object.assign(blank(), obj); save(); }

module.exports = { load, save, flush, get, replace, usingFirebase: !!FB_URL };
