/* 꼬마 왕관 원정대 — 그리기·움직임 엔진 (학생 화면, 교사 관전, TV 공용)
   © 2026 seoyuha · 무단 복제·재가공·재배포 금지 */
(function () {
  'use strict';
  const { TS, PHYS, WORLDS, CHAR_COLORS } = CQ;
  const G = {};
  window.CQG = G;

  // ---------------- 에셋 ----------------
  const tiles = new Image(); let tilesInfo = null; let ready = false;
  G.load = async function () {
    if (ready) return;
    tilesInfo = await (await fetch('img/tiles.json')).json();
    await new Promise((res, rej) => { tiles.onload = res; tiles.onerror = rej; tiles.src = 'img/tiles.png'; });
    // 선생님이 나중에 올려 줄 그림: img/char_0.png ~ char_7.png (있으면 사용)
    try {
      const a = await (await fetch('/api/assets')).json();
      (a.chars || []).forEach(i => { const im = new Image(); im.onload = () => { charImg[i] = im; charCache.clear(); }; im.src = 'img/custom/char_' + i + '.png'; });
    } catch (e) { }
    try { CVM = await (await fetch('img/g/cv_meta.json')).json(); } catch (e) { }
    await G.preload(['cv_idle_0', 'cv_idle_1', 'cv_idle_2', 'cv_idle_3', 'cv_idle_4', 'cv_idle_5', 'cv_idle_6', 'cv_idle_7', 'v_bridge_left', 'v_bridge_middle', 'v_bridge_right', 'v_chest_open', 'v_chest_opening', 'v_door_open', 'v_door_opening', 'cv_0', 'cv_1', 'cv_2', 'cv_3', 'cv_4', 'cv_5', 'cv_6', 'cv_7', 'v_term', 'v_door', 'v_gate', 'v_key', 'v_chest', 'v_lever_off', 'v_lever_on', 'v_plate_off', 'v_plate_on', 'v_bridge', 'v_portal_0', 'v_portal_1', 'v_portal_2', 'v_portal_3', 'ch_0', 'ch_1', 'ch_2', 'ch_3', 'ch_4', 'ch_5', 'ch_6', 'ch_7', 'ai_1', 'ai_2', 'ai_3', 'key_gold', 'crystal', 'door_locked', 'door_open', 'chest_closed', 'chest_open', 'checkpoint_idle', 'checkpoint_active', 'crate_idle', 'lever_idle', 'lever_blue', 'spikes', 'bridge_wood', 'timed_platform_idle', 'timed_platform_warning', 'plate_red_idle', 'plate_red_pressed', 'plate_yellow_idle', 'plate_yellow_pressed', 'question_pedestal', 'portal_00', 'portal_01', 'portal_02', 'portal_03', 'spring_idle', 'spring_extended', 'saw', 'moving_platform_low', 'glow_medium', 'torch_00', 'torch_01', 'torch_02', 'torch_03']);
    if (window.CQPixelIcons) await G.preload([...new Set(Object.values(window.CQPixelIcons.icons))]);
    ready = true;
  };
  const charImg = [];
  let CVM = null; // 새 캐릭터(v9) 시트 정보
  const CVP = { idle: 0, run: [0, 1], jump: 2, fall: 2, land: 0, push: 3, carry: 4, rescue: 4, win: 5 };
  function drawCV(g, ci, ps, t, cx, by, f, num, hgt) {
    const idle = (ps === 'idle' || ps === 'land') && I('cv_idle_' + (ci % 8));
    const sh = I('cv_' + (ci % 8)); if (!idle && (!sh || !CVM)) return false;
    let k = CVP[ps]; if (k == null) k = 0;
    if (Array.isArray(k)) k = k[Math.floor(t * 8 + (num || 0) * 0.3) % 2];
    const [ax, ay] = idle ? [64, 93] : CVM.anchor[ci % 8][k];
    const s = (hgt || 26) / 71;
    let bob = 0, sx = 1, sy = 1;
    if (ps === 'idle') { sy = 1 + Math.sin(t * 3 + (num || 0)) * 0.03; sx = 2 - sy; }
    else if (ps === 'run') bob = -Math.abs(Math.sin(t * 16 + (num || 0))) * 1.2;
    g.save(); g.translate(Math.round(cx), Math.round(by + bob)); if (f < 0) g.scale(-1, 1); g.scale(sx * s, sy * s);
    g.drawImage(idle || sh, idle ? 0 : k * 128, 0, 128, 96, -ax, -ay, 128, 96); g.restore();
    return true;
  }
  // 선생님 그래픽(img/g): 처음 쓸 때 불러오고, 다 불러오기 전에는 코드 그림으로 대신 그림
  const IMGS = {};
  const WEBP = new Set(['bg_7', 'bg_8', 'bg_9', 'bg_10', 'bg_11', 'bg_12', 'bg_13', 'title', 'menu_bg', 'lobby_bg']);
  function I(n) {
    let im = IMGS[n];
    if (!im) { im = IMGS[n] = new Image(); im.src = 'img/g/' + n + (WEBP.has(n) ? '.webp' : '.png'); }
    return im.complete && im.naturalWidth ? im : null;
  }
  G.I = I;
  G.preload = names => Promise.all(names.map(n => new Promise(res => { I(n); const im = IMGS[n]; if (im.complete) return res(); im.onload = im.onerror = () => res(); })));
  // 그림을 (cx, 바닥 by) 기준으로 높이 h에 맞춰 그림
  function drawFit(g, im, cx, by, h, opt) {
    const w = im.naturalWidth * h / im.naturalHeight;
    g.drawImage(im, cx - w / 2, by - h, w, h);
    return w;
  }
  G.drawFit = drawFit;
  // 캐릭터 시트: 80×72 칸, 기준점(40,58) — idle4 walk4 jump4 land3 push4 key3 rescue3 victory4
  const SHEET = { idle: [0, 4, 6], run: [4, 4, 9], jump: [8, 2, 8], fall: [10, 2, 8], land: [12, 3, 10], push: [15, 4, 7], carry: [19, 3, 6], rescue: [22, 3, 6], win: [25, 4, 6] };
  function tileXY(name) { const i = tilesInfo.idx[name]; if (i == null) return null; return [(i % tilesInfo.cols) * 18, Math.floor(i / tilesInfo.cols) * 18]; }
  function drawTile(ctx, name, x, y, w, h) { const t = tileXY(name); if (!t) return; ctx.drawImage(tiles, t[0], t[1], 18, 18, x, y, w || 18, h || 18); }
  G.drawTile = drawTile;

  // ---------------- 왕관 캐릭터 (독창 픽셀 스프라이트) ----------------
  const charCache = new Map();
  function charSprite(ci, pose, frame, face) {
    const key = ci + ':' + pose + ':' + frame + ':' + face;
    if (charCache.has(key)) return charCache.get(key);
    const c = document.createElement('canvas'); c.width = 24; c.height = 26;
    const g = c.getContext('2d');
    const col = CHAR_COLORS[ci % 8];
    if (charImg[ci]) { c.width = 48; c.height = 52; g.imageSmoothingEnabled = false; if (face < 0) { g.translate(48, 0); g.scale(-1, 1); } g.drawImage(charImg[ci], 0, 0, 48, 52); charCache.set(key, c); return c; }
    const px = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    // 몸 (둥근 콩알) — 바닥 y=25
    let squash = 0, lean = 0, footA = 0, footB = 0;
    if (pose === 'run') { footA = frame % 2 ? -1 : 1; footB = -footA; squash = frame % 2; }
    if (pose === 'jump') squash = -2;
    if (pose === 'fall') squash = -1;
    if (pose === 'push') lean = 1;
    if (pose === 'idle') squash = frame % 2;
    const top = 9 + squash, bot = 23;
    const cx = 12 + lean * face;
    const rows = [];
    for (let y = top; y <= bot; y++) {
      const t = (y - top) / (bot - top); // 0..1
      const w = Math.round(Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.95)) * 8.5 + 1.5);
      rows.push([y, w]);
    }
    rows.forEach(([y, w]) => px(cx - w - 1, y, (w + 1) * 2, 1, '#1c1430'));
    rows.forEach(([y, w], i) => { if (i === 0 || i === rows.length - 1) return; px(cx - w, y, w * 2, 1, col.body); });
    // 아래 그늘·위 빛
    rows.forEach(([y, w], i) => { if (i > rows.length - 5 && i < rows.length - 1) px(cx - w, y, w * 2, 1, col.dark); });
    px(cx - 5, top + 2, 3, 2, col.light); px(cx - 6, top + 4, 2, 2, col.light);
    // 발
    px(cx - 6, 23 + Math.min(0, footA), 4, 2 + Math.max(0, footA), '#1c1430');
    px(cx + 2, 23 + Math.min(0, footB), 4, 2 + Math.max(0, footB), '#1c1430');
    // 눈 (바라보는 쪽)
    const ex = cx + face * 1.5;
    const ey = top + 6;
    const blink = pose === 'blink';
    if (blink) { px(ex - 4, ey + 1, 3, 1, '#1c1430'); px(ex + 1, ey + 1, 3, 1, '#1c1430'); }
    else {
      px(ex - 4, ey, 3, 4, '#1c1430'); px(ex + 1, ey, 3, 4, '#1c1430');
      px(ex - 3 + (face > 0 ? 1 : 0), ey, 1, 1, '#ffffff'); px(ex + 2 + (face > 0 ? 1 : 0), ey, 1, 1, '#ffffff');
    }
    // 볼
    px(ex - 6, ey + 4, 2, 1, '#ff8fb0'); px(ex + 4, ey + 4, 2, 1, '#ff8fb0');
    // 입
    if (pose === 'win') { px(ex - 1, ey + 5, 3, 2, '#1c1430'); px(ex, ey + 6, 1, 1, '#ff6070'); }
    else px(ex - 1, ey + 5, 2, 1, '#1c1430');
    // 팔 (짧은)
    if (pose === 'carry' || pose === 'win') { px(cx - 10, top + 1, 2, 4, '#1c1430'); px(cx + 8, top + 1, 2, 4, '#1c1430'); }
    else if (pose === 'push') { px(cx + face * 9 - (face > 0 ? 0 : 2), top + 7, 3, 2, '#1c1430'); }
    // 왕관
    const ky = top - 6, kx = cx - 5;
    const gold = '#ffd23e', goldD = '#c88a10';
    px(kx, ky + 3, 11, 4, goldD); px(kx + 1, ky + 3, 9, 3, gold);
    px(kx, ky, 2, 4, goldD); px(kx + 4, ky - 1, 3, 5, goldD); px(kx + 9, ky, 2, 4, goldD);
    px(kx + 0.5, ky + 1, 1, 2, gold); px(kx + 5, ky, 1, 3, gold); px(kx + 9.5, ky + 1, 1, 2, gold);
    const gem = ['#ff3b5c', '#3b8cff', '#ff3b5c', '#3bd16a', '#3b8cff', '#ff3b5c', '#3b8cff', '#ffd23e'][ci % 8];
    px(kx + 5, ky + 4, 1, 1, gem); px(kx + 2, ky + 4, 1, 1, '#fff6c0'); px(kx + 8, ky + 4, 1, 1, '#fff6c0');
    charCache.set(key, c);
    return c;
  }
  G.charSprite = charSprite;
  G.drawCharIcon = function (canvas, ci, pose) {
    const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, canvas.width, canvas.height);
    const idle = pose !== 'win' && I('cv_idle_' + (ci % 8));
    if (idle) { const sc = Math.min(canvas.width / 76, canvas.height / 78); g.drawImage(idle, 26, 19, 76, 78, (canvas.width - 76 * sc) / 2, (canvas.height - 78 * sc) / 2, 76 * sc, 78 * sc); return; }
    if (I('cv_' + (ci % 8)) && CVM) { const k = pose === 'win' ? 5 : 0; const [ax, ay] = CVM.anchor[ci % 8][k]; const sc = Math.min(canvas.width / 70, canvas.height / 72); g.imageSmoothingEnabled = true; g.drawImage(I('cv_' + (ci % 8)), k * 128 + ax - 38, ay - 74, 76, 78, (canvas.width - 76 * sc) / 2, (canvas.height - 78 * sc) / 2, 76 * sc, 78 * sc); return; }
    const sh = I('ch_' + (ci % 8));
    if (sh) { const fr = (SHEET[pose === 'win' ? 'win' : 'idle'] || SHEET.idle)[0]; const k = Math.min(canvas.width / 44, canvas.height / 46); g.drawImage(sh, fr * 80 + 18, 12, 44, 48, (canvas.width - 44 * k) / 2, (canvas.height - 48 * k) / 2, 44 * k, 48 * k); return; }
    if (!sh) { const im = IMGS['ch_' + (ci % 8)]; if (im && !im._w) { im._w = 1; im.addEventListener('load', () => G.drawCharIcon(canvas, ci, pose)); } }
    const s = charSprite(ci, pose || 'idle', 0, 1);
    const k = Math.min(canvas.width / 24, canvas.height / 26);
    const kk = charImg[ci] ? k : Math.max(1, Math.floor(k));
    g.drawImage(s, (canvas.width - 24 * kk) / 2, (canvas.height - 26 * kk) / 2, 24 * kk, 26 * kk);
  };

  // ---------------- 레벨 그림 (정적 층) ----------------
  function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }
  G.buildLevel = function (L) {
    const W = L.W * TS, H = L.H * TS;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const w = L.world === 13 ? 12 : L.world;
    const solid = (x, y) => { if (x < 0 || x >= L.W) return true; if (y < 0 || y >= L.H) return y >= L.H; const t = L.tiles[y][x]; return (t >= 1 && t <= 4) || t === 7 || t === 8; };
    // 성벽 배경(벽돌)
    const wc = WORLDS[L.world].wall;
    g.fillStyle = wc;
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      if (hash(x, y) < 0.62 && y > 4) {
        g.globalAlpha = (0.20 + hash(y, x) * 0.12) * Math.min(1, (y - 4) / 3);
        const off = (y % 2) * 9;
        g.fillRect(x * TS + off % 18, y * TS + 2, 16, 7); g.fillRect(x * TS + (off + 9) % 18 - 9, y * TS + 11, 16, 6);
      }
    }
    g.globalAlpha = 1;
    // 장식(지형 위)
    const devCells = new Set();
    L.objs.forEach(o => { if (o.cells) o.cells.forEach(q => devCells.add(q.x + ',' + q.y)); else devCells.add(o.x + ',' + o.y); });
    [L.exit, L.cage, L.spawn].forEach(p => p && devCells.add(p.x + ',' + p.y));
    L.crystals.forEach(p => devCells.add(p.x + ',' + p.y)); L.signs.forEach(p => devCells.add(p.x + ',' + p.y)); L.checkpoints.forEach(p => devCells.add(p.x + ',' + p.y));
    const nd = tilesInfo.dec[w] || 0;
    for (let y = 1; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      if (L.tiles[y][x] !== 0 || !solid(x, y + 1) || L.tiles[y + 1][x] === 3 || L.tiles[y + 1][x] === 4) continue;
      if (devCells.has(x + ',' + y) || devCells.has((x - 1) + ',' + y) || devCells.has((x + 1) + ',' + y)) continue;
      const r = hash(x * 7 + 3, y * 13 + w);
      if (r < 0.2 && nd) { g.globalAlpha = 0.9; drawTile(g, 'd' + w + '_' + Math.floor(hash(x, y * 3) * nd), x * TS, y * TS); g.globalAlpha = 1; }
    }
    // 지형
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      const t = L.tiles[y][x];
      if (t === 1 || t === 2) {
        const U = solid(x, y - 1), D = solid(x, y + 1), Lf = solid(x - 1, y), R = solid(x + 1, y);
        const col = (!Lf && R) ? 0 : (Lf && !R) ? 3 : (!Lf && !R) ? 0 : 1 + ((x + y) % 2);
        const row = !U ? 0 : (!D ? 3 : 2);
        drawTile(g, 't' + w + '_' + (row * 4 + col), x * TS, y * TS);
        if (t === 2 && !U) { g.fillStyle = 'rgba(220,245,255,.55)'; g.fillRect(x * TS + 2, y * TS + 1, 14, 2); }
        if (t === 2) { g.fillStyle = 'rgba(160,220,255,.18)'; g.fillRect(x * TS, y * TS, TS, TS); }
      } else if (t === 3 || t === 4) {
        const Lc = L.tiles[y][x - 1] === t, Rc = L.tiles[y][x + 1] === t;
        drawTile(g, 'conv' + (Lc && Rc ? 1 : !Lc ? 0 : 2), x * TS, y * TS);
        g.fillStyle = '#ffd34a'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center';
        g.fillText(t === 3 ? '◀' : '▶', x * TS + 9, y * TS + 13);
      } else if (t === 7 || t === 8) {
        // 경사면: 흙 칸을 삼각형으로 잘라 그리고 윗면에 풀(왕국 색) 줄
        const X = x * TS, Y = y * TS;
        g.save(); g.beginPath();
        if (t === 7) { g.moveTo(X, Y + TS); g.lineTo(X + TS, Y); g.lineTo(X + TS, Y + TS); }
        else { g.moveTo(X, Y); g.lineTo(X + TS, Y + TS); g.lineTo(X, Y + TS); }
        g.closePath(); g.clip();
        drawTile(g, 't' + w + '_' + (2 * 4 + 1 + (x % 2)), X, Y);
        g.restore();
        const TOPC = { 7: ['#2a5a2a', '#6fbf4a'], 8: ['#8a5a26', '#e8be6a'], 9: ['#5a7aa0', '#e8f4ff'], 10: ['#4a4e66', '#aab0c4'], 11: ['#4a2e8a', '#a888ff'], 12: ['#4a4658', '#a8a6b8'] }[w] || ['#333', '#999'];
        g.lineCap = 'square';
        g.strokeStyle = '#1c1430'; g.lineWidth = 5; g.beginPath();
        if (t === 7) { g.moveTo(X, Y + TS); g.lineTo(X + TS, Y); } else { g.moveTo(X, Y); g.lineTo(X + TS, Y + TS); } g.stroke();
        g.strokeStyle = TOPC[0]; g.lineWidth = 3.4; g.stroke();
        g.strokeStyle = TOPC[1]; g.lineWidth = 1.4; g.beginPath();
        if (t === 7) { g.moveTo(X + 1, Y + TS - 2); g.lineTo(X + TS - 1, Y + 0); } else { g.moveTo(X + 1, Y + 0); g.lineTo(X + TS - 1, Y + TS - 2); } g.stroke();
      } else if (t === 5) {
        // 나무 발판
        g.fillStyle = '#3a2416'; g.fillRect(x * TS, y * TS, TS, 6);
        g.fillStyle = '#a8703c'; g.fillRect(x * TS, y * TS + 1, TS, 4);
        g.fillStyle = '#d29a5a'; g.fillRect(x * TS, y * TS + 1, TS, 1);
        g.fillStyle = '#3a2416'; g.fillRect(x * TS + 8, y * TS + 1, 1, 4);
      } else if (t === 6 && I('spikes')) {
        const sp = I('spikes'); g.drawImage(sp, x * TS - 1, y * TS + 6, TS + 2, 12);
      } else if (t === 6) {
        g.fillStyle = '#1c1430';
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x * TS + k * 6, y * TS + 18); g.lineTo(x * TS + k * 6 + 3, y * TS + 6); g.lineTo(x * TS + k * 6 + 6, y * TS + 18); g.fill(); }
        g.fillStyle = '#d9dde8';
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x * TS + k * 6 + 1, y * TS + 18); g.lineTo(x * TS + k * 6 + 3, y * TS + 8); g.lineTo(x * TS + k * 6 + 5, y * TS + 18); g.fill(); }
      }
    }
    // 표지판 기둥
    L.signs.forEach(s => {
      const x = s.x * TS, y = s.y * TS;
      g.fillStyle = '#3a2416'; g.fillRect(x + 8, y + 8, 3, 10);
      g.fillStyle = '#3a2416'; g.fillRect(x + 1, y + 1, 16, 10);
      g.fillStyle = '#c99050'; g.fillRect(x + 2, y + 2, 14, 8);
      g.fillStyle = '#3a2416'; g.fillRect(x + 8, y + 3, 2, 4); g.fillRect(x + 8, y + 8, 2, 1);
    });
    return c;
  };

  // 배경(밤의 성) — 화면 크기마다 한 번
  G.buildBackdrop = function (world, w, h) {
    const bgi = I('bg_' + world);
    if (bgi) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      const k = Math.max(w / bgi.naturalWidth, h / bgi.naturalHeight);
      g.drawImage(bgi, (w - bgi.naturalWidth * k) / 2, (h - bgi.naturalHeight * k) / 2, bgi.naturalWidth * k, bgi.naturalHeight * k);
      g.fillStyle = 'rgba(8,8,20,.35)'; g.fillRect(0, 0, w, h); // 캐릭터와 장치가 잘 보이게 살짝 어둡게
      c._img = true; return c;
    }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const W0 = WORLDS[world];
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, W0.sky[0]); gr.addColorStop(1, W0.sky[1]);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,230,' + (0.25 + hash(i, 7) * 0.6) + ')'; const s = hash(i, 3) < 0.15 ? 2 : 1; g.fillRect(hash(i, 1) * w, hash(i, 2) * h * 0.6, s, s); }
    // 달
    const mr = Math.max(8, Math.min(w, h) * 0.07);
    g.fillStyle = 'rgba(255,245,200,.10)'; g.beginPath(); g.arc(w * 0.82, h * 0.16, mr * 1.8, 0, 7); g.fill();
    g.fillStyle = '#fff4c8'; g.beginPath(); g.arc(w * 0.82, h * 0.16, mr, 0, 7); g.fill();
    g.fillStyle = W0.sky[0]; g.beginPath(); g.arc(w * 0.82 + mr * 0.4, h * 0.16 - mr * 0.25, mr * 0.85, 0, 7); g.fill();
    return c;
  };
  // 멀리 보이는 성 실루엣 (시차 스크롤)
  G.drawSilhouette = function (g, world, camX, w, h, s) {
    const col = 'rgba(8,8,22,.55)';
    g.fillStyle = col;
    const base = h * 0.78;
    const off = -(camX * 0.25 * s) % (360 * s);
    for (let k = -1; k < w / (360 * s) + 2; k++) {
      const x0 = off + k * 360 * s;
      g.fillRect(x0 + 20 * s, base - 70 * s, 50 * s, 200 * s);
      g.fillRect(x0 + 10 * s, base - 85 * s, 70 * s, 18 * s);
      for (let i = 0; i < 5; i++) g.fillRect(x0 + (12 + i * 14) * s, base - 95 * s, 8 * s, 10 * s);
      g.fillRect(x0 + 90 * s, base - 40 * s, 160 * s, 200 * s);
      for (let i = 0; i < 11; i++) g.fillRect(x0 + (90 + i * 15) * s, base - 50 * s, 8 * s, 10 * s);
      g.fillRect(x0 + 260 * s, base - 110 * s, 40 * s, 240 * s);
      g.beginPath(); g.moveTo(x0 + 255 * s, base - 110 * s); g.lineTo(x0 + 280 * s, base - 150 * s); g.lineTo(x0 + 305 * s, base - 110 * s); g.fill();
      g.fillStyle = 'rgba(255,210,110,.5)';
      g.fillRect(x0 + 35 * s, base - 50 * s, 5 * s, 8 * s); g.fillRect(x0 + 140 * s, base - 20 * s, 5 * s, 8 * s); g.fillRect(x0 + 276 * s, base - 80 * s, 5 * s, 8 * s);
      g.fillStyle = col;
    }
  };

  // ---------------- 장치 그림 ----------------
  const TERM_ICON = { order: '🧱', talk: '💬', read: '📜', code: '🔐', crown: '👑' };
  const TERM_KO = { order: '단어 다리', talk: '대화 릴레이', read: '읽기 암호', code: '공동 암호', crown: '왕관 문제' };
  G.TERM_ICON = TERM_ICON; G.TERM_KO = TERM_KO;
  const CHOICE_COL = ['#ff5a6a', '#3f9cff', '#4cd06a', '#ffcc33'];

  // R: 렌더 상태 {L, layer, dyn, gateAnim, t, boxes, players(그릴 목록), me}
  // Local visual transition only; authoritative server state remains unchanged.
  function openingFrame(R, id, state, t) {
    const states = R.visualStates || (R.visualStates = {});
    let v = states[id];
    if (!v) v = states[id] = { state, at: -Infinity };
    else if (v.state !== state) { v.state = state; v.at = state ? t : -Infinity; }
    return state && t - v.at < 0.32;
  }
  // Keep post proportions; repeat/crop only the center plank, with deck aligned to collision top.
  function drawSplitBridge(g, left, middle, right, x0, x1, y) {
    const width = x1 - x0, scale = Math.min(0.24, width / 150);
    const h = 110 * scale, lw = left.naturalWidth * scale, rw = right.naturalWidth * scale;
    const start = x0 - 60 * scale, end = x1 + 83 * scale;
    const top = y - 49 * scale;
    g.drawImage(left, start, top, lw, h);
    const from = start + lw, to = end - rw, step = middle.naturalWidth * scale;
    for (let x = from; x < to - 0.001; x += step) {
      const w = Math.min(step, to - x);
      g.drawImage(middle, 0, 0, middle.naturalWidth * w / step, middle.naturalHeight, x, top, w, h);
    }
    g.drawImage(right, end - rw, top, rw, h);
  }
  // Decorative torches: deterministic positions, no collision or server state.
  G.torchPositions = function (L) {
    if (L._visualTorches) return L._visualTorches;
    const occupied = new Set();
    const mark = p => { if (p) occupied.add(p.x + ',' + p.y); };
    [L.spawn, L.exit, L.cage, ...L.crystals, ...L.checkpoints, ...L.signs, ...(L.foods || [])].forEach(mark);
    L.objs.forEach(o => o.cells ? o.cells.forEach(mark) : mark(o));
    const spots = [];
    for (let x = 3; x < L.W - 2; x++) for (let y = 2; y < L.H - 1; y++) {
      if (L.tiles[y][x] !== 0 || L.tiles[y-1][x] !== 0 || ![1,2].includes(L.tiles[y+1][x])) continue;
      if ([-1,0,1].some(dx => occupied.has((x+dx)+','+y))) continue;
      if (hash(x*11+L.world,y*7) > .23 || spots.some(q => Math.hypot(q.x/TS-x,q.y/TS-y) < 7)) continue;
      spots.push({x:x*TS+9,y:y*TS+5});
    }
    return L._visualTorches = spots;
  };
  G.drawTorch = function(g, q, t) {
    const x=q.x, y=q.y, f=Math.floor(t*8+x*.13)%4;
    g.save();
    g.fillStyle='#30241b'; g.fillRect(x-2,y+3,4,9);
    g.fillStyle='#96703b'; g.fillRect(x-1,y+3,2,8);
    g.fillStyle='#5e4229'; g.fillRect(x-4,y+2,8,3);
    g.fillStyle='#c76727'; g.fillRect(x-3,y-3,6,5);
    g.fillStyle='#eea943'; g.fillRect(x-2,y-5-(f%2),4,7);
    g.fillStyle='#ffe5a0'; g.fillRect(x-1,y-3,2,4);
    g.restore();
  };
  G.drawWorld = function (g, R, t) {
    const L = R.L, dyn = R.dyn || {};
    g.drawImage(R.layer, 0, 0);
    const gates = dyn.gates || {};
    // 다리·창살
    for (const o of L.objs) {
      if (o.t !== 'gate' && o.t !== 'bridge') continue;
      const open = !!gates[o.key];
      const a = R.anim[o.key] = R.anim[o.key] == null ? (open ? 1 : 0) : R.anim[o.key] + ((open ? 1 : 0) - R.anim[o.key]) * 0.15;
      if (o.t === 'gate') {
        if (a > 0.98) {
          o.cells.forEach(cc => { if (cc.y === Math.min(...o.cells.map(q => q.y))) { g.fillStyle = '#2b2b3a'; g.fillRect(cc.x * TS, cc.y * TS, TS, 3); } });
          continue;
        }
        const top = Math.min(...o.cells.map(q => q.y)), bot = Math.max(...o.cells.map(q => q.y));
        const x = o.cells[0].x * TS, yTop = top * TS, hh = (bot - top + 1) * TS;
        const lift = a * hh;
        g.save(); g.beginPath(); g.rect(x - 14, yTop, TS + 28, hh + 2); g.clip();
        g.fillStyle = '#1b1b28'; g.fillRect(x + 1, yTop - lift, TS - 2, hh);
        g.fillStyle = '#7d8398';
        for (let i = 0; i < 4; i++) g.fillRect(x + 2 + i * 4, yTop - lift, 2, hh);
        g.fillStyle = '#b7bccc';
        for (let yy = 0; yy < hh; yy += 18) g.fillRect(x + 1, yTop - lift + yy + 6, TS - 2, 2);
        // 열쇠구멍 표시
        g.fillStyle = '#ffd23e'; g.fillRect(x + 7, yTop - lift + hh - 12, 4, 4);
        const vg = I('v_gate');
        if (vg) drawFit(g, vg, x + 9, yTop - lift + hh + 1, 34);
        g.restore();
      } else {
        const left = I('v_bridge_left'), middle = I('v_bridge_middle'), right = I('v_bridge_right');
        const split = left && middle && right;
        const vb = I('v_bridge'), bw = (split || vb) ? null : I('bridge_wood');
        if ((split || vb) && a > 0.02) { const xs = o.cells.map(c => c.x), x0 = Math.min(...xs) * TS, x1 = (Math.max(...xs) + 1) * TS, yy = o.cells[0].y * TS; g.save(); g.globalAlpha = a; if (split) drawSplitBridge(g, left, middle, right, x0, x1, yy); else g.drawImage(vb, x0 - 10, yy - 9, x1 - x0 + 20, 16); g.restore(); }
        if (bw && a > 0.02) {
          const xs = o.cells.map(c => c.x), x0 = Math.min(...xs) * TS, x1 = (Math.max(...xs) + 1) * TS, yy = o.cells[0].y * TS;
          g.globalAlpha = a; g.drawImage(bw, x0 - 2, yy - 3, x1 - x0 + 4, 12); g.globalAlpha = 1;
        }
        o.cells.forEach(cc => {
          const x = cc.x * TS, y = cc.y * TS;
          if (a > 0.02 && !bw && !vb && !split) {
            g.globalAlpha = a;
            g.fillStyle = '#3a2416'; g.fillRect(x, y, TS, 7);
            g.fillStyle = '#c08048'; g.fillRect(x + 1, y + 1, TS - 2, 5);
            g.fillStyle = '#e8b070'; g.fillRect(x + 1, y + 1, TS - 2, 1);
            g.globalAlpha = 1;
          }
          if (a < 0.9) { g.strokeStyle = 'rgba(255,230,150,' + (0.35 + 0.25 * Math.sin(t * 4)) + ')'; g.setLineDash([3, 3]); g.strokeRect(x + 1.5, y + 0.5, TS - 3, 6); g.setLineDash([]); }
        });
      }
    }
    const plates = new Set(dyn.plates || []);
    for (const o of L.objs) {
      const x = o.x * TS, y = o.y * TS;
      if ((o.t === 'plate' || o.t === 'hold') && I('plate_red_idle')) {
        const on = plates.has(o.uid);
        const im = o.t === 'plate' && I('v_plate_off') ? I(on ? 'v_plate_on' : 'v_plate_off') : (I((o.t === 'hold' ? 'plate_yellow_' : 'plate_red_') + (on ? 'pressed' : 'idle')) || I('plate_red_idle'));
        drawFit(g, im, x + 9, y + TS + 1, on ? 11 : 10);
      } else if (o.t === 'plate' || o.t === 'hold') {
        const on = plates.has(o.uid);
        g.save(); if (on) g.translate(0, 3);
        drawTile(g, o.t === 'hold' ? 'btnB' : 'btnR', x, y);
        g.restore();
        if (on) { g.fillStyle = 'rgba(255,240,140,.35)'; g.fillRect(x, y + 14, TS, 4); }
      } else if (o.t === 'pad') {
        const on = plates.has(o.uid);
        g.strokeStyle = on ? '#7dff9a' : '#ffd23e'; g.lineWidth = 1; g.setLineDash([2, 2]);
        g.strokeRect(x + 1.5, y + 1.5, TS - 3, TS - 3); g.setLineDash([]);
        g.fillStyle = on ? 'rgba(125,255,154,.25)' : 'rgba(255,210,62,.15)'; g.fillRect(x + 1, y + 14, TS - 2, 4);
      } else if (o.t === 'seq' && I('timed_platform_idle')) {
        const sq = (dyn.seq || {})[o.id] || {}; const wi = R.seqWord ? R.seqWord(o) : -1;
        const lit = sq.done || (wi >= 0 && wi < (sq.idx || 0));
        const on = plates.has(o.uid);
        drawFit(g, I(lit ? 'timed_platform_warning' : 'timed_platform_idle') || I('timed_platform_idle'), x + 9, y + TS + 2 + (on ? 1 : 0), 9);
        if (lit) { g.fillStyle = 'rgba(255,220,90,.22)'; g.fillRect(x - 3, y - 4, TS + 6, 20); }
      } else if (o.t === 'seq') {
        const sq = (dyn.seq || {})[o.id] || {}; const wi = R.seqWord ? R.seqWord(o) : -1;
        const lit = sq.done || (wi >= 0 && wi < (sq.idx || 0));
        const on = plates.has(o.uid);
        g.fillStyle = '#1c1430'; g.fillRect(x - 1, y + 12 + (on ? 2 : 0), TS + 2, 6);
        g.fillStyle = lit ? '#ffd23e' : '#c9a36a'; g.fillRect(x, y + 13 + (on ? 2 : 0), TS, 4);
        if (lit) { g.fillStyle = 'rgba(255,220,90,.25)'; g.fillRect(x - 2, y - 4, TS + 4, 20); }
      } else if (o.t === 'choice') {
        const on = plates.has(o.uid); const oi = R.choiceOpt ? R.choiceOpt(o) : 0;
        g.fillStyle = '#1c1430'; g.fillRect(x - 1, y + 12 + (on ? 2 : 0), TS + 2, 6);
        g.fillStyle = CHOICE_COL[oi % 4]; g.fillRect(x, y + 13 + (on ? 2 : 0), TS, 4);
      } else if (o.t === 'term' && I('question_pedestal')) {
        const solved = o.kind === 'code' ? (dyn.code || {})[o.id] : o.kind === 'crown' ? (dyn.crown || {})[R.me] : (dyn.solved || {})[o.id];
        if (!solved) { g.fillStyle = 'rgba(255,220,100,' + (0.12 + 0.08 * Math.sin(t * 3 + o.x)) + ')'; g.beginPath(); g.arc(x + 9, y + 9, 15, 0, 7); g.fill(); }
        g.globalAlpha = solved ? 0.6 : 1; drawFit(g, I('v_term') || I('question_pedestal'), x + 9, y + TS + 1, 24); g.globalAlpha = 1;
      } else if (o.t === 'term') {
        const solved = o.kind === 'code' ? (dyn.code || {})[o.id] : o.kind === 'crown' ? (dyn.crown || {})[R.me] : (dyn.solved || {})[o.id];
        g.fillStyle = '#1c1430'; g.fillRect(x + 2, y + 6, 14, 12);
        g.fillStyle = '#8a8fa8'; g.fillRect(x + 3, y + 7, 12, 10);
        g.fillStyle = '#b8bdd0'; g.fillRect(x + 3, y + 7, 12, 2);
        g.fillStyle = solved ? '#58f08a' : '#ffd23e';
        g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + o.x);
        g.fillRect(x + 5, y + 10, 8, 5); g.globalAlpha = 1;
      } else if (o.t === 'lever' && I('lever_idle')) {
        const on = (dyn.levers || {})[o.uid];
        g.save(); g.translate(x + 9, 0); if (!on) g.scale(-1, 1); drawFit(g, I(on ? 'v_lever_on' : 'v_lever_off') || I(on ? 'lever_blue' : 'lever_idle') || I('lever_idle'), 0, y + TS + 1, 17); g.restore();
      } else if (o.t === 'lever') {
        const on = (dyn.levers || {})[o.uid];
        g.fillStyle = '#1c1430'; g.fillRect(x + 3, y + 13, 12, 5);
        g.fillStyle = '#6c7088'; g.fillRect(x + 4, y + 14, 10, 3);
        g.save(); g.translate(x + 9, y + 14); g.rotate(on ? 0.6 : -0.6);
        g.fillStyle = '#1c1430'; g.fillRect(-1.5, -11, 3, 11);
        g.fillStyle = on ? '#58f08a' : '#ff5a6a'; g.beginPath(); g.arc(0, -11, 3, 0, 7); g.fill();
        g.restore();
      } else if (o.t === 'portal' && I('portal_00')) {
        const pf = I('v_portal_' + (Math.floor(t * 6) % 4)) || I('portal_0' + (Math.floor(t * 6) % 4)) || I('portal_00');
        drawFit(g, pf, x + 9, y + TS + 1, 30);
      } else if (o.t === 'portal') {
        g.save(); g.translate(x + 9, y + 6);
        for (let k = 0; k < 3; k++) {
          g.strokeStyle = ['#c9a8ff', '#8f6bff', '#5a3cff'][k]; g.lineWidth = 2;
          g.beginPath(); g.ellipse(0, 0, 7 - k * 2, 12 - k * 3, Math.sin(t * 2 + k) * 0.2, t * 3 + k, t * 3 + k + 4.5); g.stroke();
        }
        g.fillStyle = 'rgba(200,170,255,.25)'; g.beginPath(); g.ellipse(0, 0, 8, 13, 0, 0, 7); g.fill();
        g.restore();
      }
    }
    // 수정(? 영어 문제)
    const cry = I('crystal');
    if (cry) L.crystals.forEach(c => {
      const x = c.x * TS + 9, y = c.y * TS + 8 + Math.sin(t * 2.5 + c.x) * 2;
      g.fillStyle = 'rgba(120,200,255,' + (0.16 + 0.06 * Math.sin(t * 3 + c.x)) + ')'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill();
      drawFit(g, cry, x, y + 8, 17);
    });
    else L.crystals.forEach(c => {
      const x = c.x * TS + 9, y = c.y * TS + 8 + Math.sin(t * 2.5 + c.x) * 2;
      g.fillStyle = 'rgba(140,200,255,.18)'; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill();
      g.fillStyle = '#1c1430'; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y); g.closePath(); g.fill();
      g.fillStyle = '#7fd4ff'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y); g.lineTo(x, y + 7); g.lineTo(x - 5, y); g.closePath(); g.fill();
      g.fillStyle = '#d8f4ff'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 2, y - 1); g.lineTo(x - 2, y - 1); g.closePath(); g.fill();
      g.fillStyle = '#1c3c6c'; g.font = 'bold 7px sans-serif'; g.textAlign = 'center'; g.fillText('?', x, y + 3);
    });
    // 체크포인트
    L.checkpoints.forEach(c => {
      const on = dyn.cp != null && dyn.cp >= c.i, im = I(on ? 'checkpoint_active' : 'checkpoint_idle');
      if (im) drawFit(g, im, c.x * TS + 9, c.y * TS + TS + 1, 20); else drawTile(g, on ? 'flagR' : 'flagB', c.x * TS, c.y * TS);
    });
    // 간식
    const eaten = new Set(dyn.foods || []);
    L.foods.forEach(f => { if (!eaten.has(f.i)) drawTile(g, 'food' + ((f.i + L.W) % 10), f.x * TS, f.y * TS + Math.sin(t * 3 + f.i) * 1.5); });
    // 출구 문
    const doorOpening = openingFrame(R, 'exitDoor', !!dyn.door, t);
    const doorIm = L.exit && (dyn.door ? ((doorOpening && I('v_door_opening')) || I('v_door_open') || I('door_open')) : (I('v_door') || I('door_locked')));
    if (doorIm) {
      const x = L.exit.x * TS, y = (L.exit.y - 1) * TS;
      if (dyn.door) { g.fillStyle = 'rgba(255,230,140,' + (0.2 + 0.12 * Math.sin(t * 5)) + ')'; g.fillRect(x - 10, y - 6, 38, 44); }
      drawFit(g, doorIm, x + 9, y + 36 + 1, 38);
    } else if (L.exit) {
      const x = L.exit.x * TS, y = (L.exit.y - 1) * TS;
      g.fillStyle = '#1c1430'; g.beginPath(); g.moveTo(x - 1, y + 36); g.lineTo(x - 1, y + 8); g.arc(x + 9, y + 9, 10, Math.PI, 0); g.lineTo(x + 19, y + 36); g.fill();
      if (dyn.door) {
        const gr = g.createLinearGradient(0, y, 0, y + 36); gr.addColorStop(0, '#fff2a8'); gr.addColorStop(1, '#ffb347');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y + 36); g.lineTo(x + 1, y + 9); g.arc(x + 9, y + 9, 8, Math.PI, 0); g.lineTo(x + 17, y + 36); g.fill();
        g.fillStyle = 'rgba(255,230,140,' + (0.25 + 0.15 * Math.sin(t * 5)) + ')'; g.fillRect(x - 6, y - 4, 30, 42);
      } else {
        g.fillStyle = '#8a5a2e'; g.beginPath(); g.moveTo(x + 1, y + 36); g.lineTo(x + 1, y + 9); g.arc(x + 9, y + 9, 8, Math.PI, 0); g.lineTo(x + 17, y + 36); g.fill();
        g.fillStyle = '#5c3a1c'; for (let i = 0; i < 3; i++) g.fillRect(x + 4 + i * 5, y + 4, 1, 32);
        g.fillStyle = '#ffd23e'; g.fillRect(x + 6, y + 18, 6, 5); g.fillStyle = '#1c1430'; g.fillRect(x + 8, y + 20, 2, 2);
        g.strokeStyle = '#ffd23e'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 9, y + 18, 2.4, Math.PI, 0); g.stroke();
      }
    }
    // 열쇠 상자 / 열쇠
    if (L.cage) {
      const k = dyn.key || { st: 'locked' };
      const cx = L.cage.x * TS, cy = L.cage.y * TS;
      const chestOpening = openingFrame(R, 'keyChest', k.st !== 'locked', t);
      const chI = k.st === 'locked' ? (I('v_chest') || I('chest_closed')) : ((chestOpening && I('v_chest_opening')) || I('v_chest_open') || I('chest_open'));
      if (chI) drawFit(g, chI, cx + 9, cy + TS + 1, 16); else drawTile(g, k.st === 'locked' ? 'chest' : 'chestO', cx, cy);
      if (k.st === 'locked') { g.fillStyle = 'rgba(255,210,62,' + (0.15 + 0.1 * Math.sin(t * 3)) + ')'; g.beginPath(); g.arc(cx + 9, cy + 9, 11, 0, 7); g.fill(); }
      if (k.st === 'free') drawKey(g, k.x + 6, k.y + 6 + Math.sin(t * 4) * 2, t);
    }
    // 스프링·움직이는 발판·톱날
    (L.extras || []).forEach(e => {
      const tt = R.time || 0;
      if (e.t === 'spring') {
        const x = e.x * TS, by = (e.y + 1) * TS + 1;
        const up = R.springAt && R.springAt[e.i] && performance.now() - R.springAt[e.i] < 260;
        const im = I(up ? 'spring_extended' : 'spring_idle');
        if (im) drawFit(g, im, x + 9, by, up ? 18 : 11);
        else { g.fillStyle = '#c0c4d8'; g.fillRect(x + 3, by - 9, 12, 3); g.fillStyle = '#ff5a6a'; g.fillRect(x + 2, by - 12, 14, 3); }
      } else if (e.t === 'mplat') {
        const q = CQ.extraPos(e, tt), w = (e.w || 2) * TS;
        const im = I('moving_platform_low');
        if (im) g.drawImage(im, q.x - 2, q.y - 3, w + 4, 12);
        else { g.fillStyle = '#3a3a48'; g.fillRect(q.x, q.y, w, 6); g.fillStyle = '#ffd23e'; for (let k = 0; k < w; k += 6) g.fillRect(q.x + k, q.y + 1, 3, 4); }
      } else if (e.t === 'saw') {
        const q = CQ.extraPos(e, tt), cx = q.x + 9, cy = q.y + 10;
        g.strokeStyle = 'rgba(30,30,40,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(e.x * TS + 9, cy + 7); g.lineTo((e.x + (e.dx || 0)) * TS + 9, cy + 7); g.stroke();
        const im = I('saw');
        g.save(); g.translate(cx, cy); g.rotate(tt * 9);
        if (im) g.drawImage(im, -9, -9, 18, 18); else { g.fillStyle = '#c0c4d8'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); }
        g.restore();
      }
    });
    // 상자
    const crI = I('crate_idle');
    (R.boxes || []).forEach(b => {
      const bx = Math.round(b.x), by = Math.round(b.y);
      if (crI) {
        g.drawImage(crI, bx - 1, by - 1, TS + 2, TS + 1);
        if (b.heavy) { g.fillStyle = '#1c1430'; g.fillRect(bx + 4, by + 5, 10, 8); g.fillStyle = '#ffd23e'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.fillText('2', bx + 9, by + 12); g.strokeStyle = '#3a3a48'; g.lineWidth = 1.5; g.strokeRect(bx + 0.5, by + 0.5, TS - 1, TS - 1); }
      } else drawTile(g, b.heavy ? 'crateH' : 'crate', bx, by);
    });
  };
  function drawKey(g, x, y, t) {
    const ki = I('v_key') || I('key_gold'); if (ki) { g.fillStyle = 'rgba(255,230,120,.25)'; g.beginPath(); g.arc(x, y, 10 + Math.sin(t * 6), 0, 7); g.fill(); drawFit(g, ki, x, y + 7, 15); return; }
    g.fillStyle = 'rgba(255,230,120,.3)'; g.beginPath(); g.arc(x, y, 9 + Math.sin(t * 6), 0, 7); g.fill();
    g.fillStyle = '#1c1430'; g.beginPath(); g.arc(x - 3, y, 4.5, 0, 7); g.fill(); g.fillRect(x - 1, y - 1.5, 10, 4); g.fillRect(x + 5, y + 1, 2, 4); g.fillRect(x + 8, y + 1, 2, 3);
    g.fillStyle = '#ffd23e'; g.beginPath(); g.arc(x - 3, y, 3.2, 0, 7); g.fill(); g.fillRect(x, y - 0.5, 9, 2);
    g.fillStyle = '#1c1430'; g.beginPath(); g.arc(x - 3, y, 1.2, 0, 7); g.fill();
  }
  G.drawKey = drawKey;

  // 캐릭터 하나 그리기 (world 좌표)
  G.drawPlayer = function (g, p, t) {
    if (p.esc) return;
    const cx0 = p.x + PHYS.W / 2, by0 = p.y + PHYS.H + 1;
    if (p.ai) {
      const rb = I('ai_' + (1 + (Math.abs(p.num || 0) % 3)));
      if (rb) {
        g.globalAlpha = p.conn === false ? 0.35 : 1;
        const bob = p.pose === 'run' ? -Math.abs(Math.sin(t * 14 + p.num)) * 1.5 : Math.sin(t * 3 + p.num) * 0.6;
        g.save(); g.translate(cx0, by0 + bob); if (p.f < 0) g.scale(-1, 1); drawFit(g, rb, 0, 0, 24); g.restore();
        g.globalAlpha = 1; return;
      }
    }
    {
      let ps = p.carry ? 'carry' : (p.pose || 'idle');
      g.globalAlpha = p.conn === false ? 0.35 : 1;
      if (p.blinkInv && Math.floor(t * 12) % 2) g.globalAlpha = 0.3;
      const ok = drawCV(g, p.c || 0, ps, t, cx0, by0, p.f, p.num);
      g.globalAlpha = 1;
      if (ok) return;
    }
    const sh = I('ch_' + ((p.c || 0) % 8));
    if (sh) {
      let ps = p.carry ? 'carry' : (p.pose || 'idle');
      if (ps === 'jump' && p.vy > -60) ps = 'fall';
      const A = SHEET[ps] || SHEET.idle;
      const n = A[1], fps = A[2];
      let fi = Math.floor(t * fps + (p.num || 0) * 0.37) % n;
      if (ps === 'carry') fi = Math.min(n - 1, 1 + (Math.floor(t * 3) % 2));
      const fr = A[0] + fi, K = 0.6;
      g.globalAlpha = p.conn === false ? 0.35 : 1;
      if (p.blinkInv && Math.floor(t * 12) % 2) g.globalAlpha = 0.3;
      g.save(); g.translate(Math.round(cx0), Math.round(by0)); if (p.f < 0) g.scale(-1, 1);
      g.drawImage(sh, fr * 80, 0, 80, 72, -40 * K, -58 * K, 80 * K, 72 * K);
      g.restore(); g.globalAlpha = 1;
      if (p.carry) { const k = I('key_gold'); if (k) drawFit(g, k, cx0, p.y - 7 + Math.sin(t * 5), 13); else drawKey(g, cx0 - 2, p.y - 12, t); }
      return;
    }
    const pose = p.carry ? 'carry' : p.pose || 'idle';
    const frame = Math.floor(t * (pose === 'run' ? 10 : 2.2) + (p.num || 0)) % 2;
    let ps = pose;
    if (pose === 'idle' && Math.floor(t * 0.7 + (p.num || 0) * 0.37) % 6 === 0 && (t * 0.7 + (p.num || 0) * 0.37) % 1 < 0.12) ps = 'blink';
    const s = charSprite(p.c, ps, frame, p.f >= 0 ? 1 : -1);
    const x = Math.round(p.x + PHYS.W / 2 - 12), y = Math.round(p.y + PHYS.H - 26 + 1);
    g.globalAlpha = p.conn === false ? 0.35 : 1;
    if (p.blinkInv && Math.floor(t * 12) % 2) g.globalAlpha = 0.3;
    if (charImg[p.c % 8]) {
      // 선생님 그림(한 장): 움직임은 늘이기·기울이기로 표현
      let sx = 1, sy = 1, rot = 0, dy = 0;
      if (ps === 'run') { dy = -Math.abs(Math.sin(t * 16 + (p.num || 0))) * 1.6; rot = Math.sin(t * 16 + (p.num || 0)) * 0.06; }
      else if (ps === 'jump') { sx = 0.9; sy = 1.1; }
      else if (ps === 'fall') { sx = 0.95; sy = 1.05; }
      else if (ps === 'push') { rot = 0.14 * (p.f >= 0 ? 1 : -1); }
      else if (ps === 'carry' || ps === 'win') { dy = -Math.abs(Math.sin(t * 6)) * 1.2; }
      else { sy = 1 + Math.sin(t * 3 + (p.num || 0)) * 0.025; sx = 2 - sy; }
      g.save(); g.translate(x + 12, y + 26 + dy); g.rotate(rot); g.scale(sx, sy);
      g.drawImage(s, -12, -26, 24, 26); g.restore();
    } else g.drawImage(s, x, y);
    g.globalAlpha = 1;
    if (p.carry) drawKey(g, p.x + PHYS.W / 2 - 2, p.y - 12, t);
  };

  // ---------------- 효과음 (파일 없이 만들기) ----------------
  let AC = null, muted = false;
  G.setMuted = m => { muted = m; if (musicEl) { if (m || musicOff) musicEl.pause(); else musicEl.play().catch(() => { }); } };
  G.isMuted = () => muted;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function tone(f, d, type, vol, slide, delay) {
    const a = ac(); if (!a || muted) return;
    const t0 = a.currentTime + (delay || 0);
    const o = a.createOscillator(), gn = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t0 + d);
    gn.gain.setValueAtTime((vol || 0.08), t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(gn).connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02);
  }
  const SFX = {
    jump: () => tone(420, 0.12, 'square', 0.05, 1.8),
    land: () => tone(160, 0.05, 'triangle', 0.05),
    ding: () => { tone(880, 0.1, 'square', 0.06); tone(1320, 0.18, 'square', 0.06, 1, 0.08); },
    good: () => { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.14, 'square', 0.05, 1, i * 0.07)); },
    buzz: () => tone(140, 0.25, 'sawtooth', 0.06, 0.7),
    open: () => { tone(220, 0.25, 'triangle', 0.08, 2.2); tone(330, 0.3, 'square', 0.03, 2, 0.1); },
    key: () => { [988, 1319, 1568, 1976].forEach((f, i) => tone(f, 0.12, 'square', 0.05, 1, i * 0.06)); },
    pick: () => { tone(784, 0.08, 'square', 0.06); tone(1175, 0.12, 'square', 0.06, 1, 0.06); },
    door: () => { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, 1, i * 0.09)); },
    enter: () => tone(523, 0.2, 'triangle', 0.07, 2),
    food: () => { tone(1046, 0.06, 'square', 0.05); tone(1568, 0.1, 'square', 0.05, 1, 0.05); },
    tick: () => tone(1200, 0.05, 'square', 0.04),
    lever: () => tone(300, 0.08, 'square', 0.06, 0.6),
    hurt: () => tone(300, 0.3, 'sawtooth', 0.06, 0.3),
    signal: () => { tone(1500, 0.06, 'sine', 0.06); tone(1800, 0.08, 'sine', 0.06, 1, 0.07); },
    portal: () => tone(300, 0.35, 'sine', 0.07, 3),
    clear: () => { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.18, 'square', 0.05, 1, i * 0.11)); }
  };
  // 선생님 음향 세트(audio/sfx): 불러오기 전에는 위의 코드 소리로 대신
  const SFX_FILE = { footstep: 'footstep', push: 'push', plate_off: 'plate_off', rescue: 'rescue', jump: 'jump', land: 'land', ding: 'correct', good: 'correct', buzz: 'incorrect', open: 'gate_open', key: 'chest_open', pick: 'key_pickup', door: 'gate_open', enter: 'team_ready', food: 'crystal', tick: 'click', lever: 'lever', hurt: 'respawn', signal: 'team_ready', portal: 'portal', clear: 'stage_clear', count: 'countdown', go: 'go', checkpoint: 'checkpoint', timeup: 'time_up', complete: 'quest_complete', hint: 'hint', plate: 'plate_on', danger: 'danger', kingdom: 'kingdom_clear' };
  const BUF = {}; let sfxLoading = false;
  function loadSfx() {
    if (sfxLoading || !AC) return; sfxLoading = true;
    [...new Set(Object.values(SFX_FILE))].forEach(f => fetch('audio/sfx/' + f + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(d => { BUF[f] = d; }).catch(() => { }));
  }
  let sfxVol = 0.45;
  G.sfx = n => {
    if (muted) return;
    try {
      const f = SFX_FILE[n], b = f && BUF[f];
      if (b && AC) { const src = AC.createBufferSource(), gn = AC.createGain(); gn.gain.value = sfxVol; src.buffer = b; src.connect(gn).connect(AC.destination); src.start(); return; }
      SFX[n] && SFX[n]();
    } catch (e) { }
  };
  G.unlockAudio = () => { ac(); loadSfx(); if (musicWant && musicEl && musicEl.paused && !musicOff && !muted) musicEl.play().catch(() => { }); };
  // 배경 음악
  const TRACK = { 7: 'green_kingdom', 8: 'hourglass_temple', 9: 'ice_kingdom', 10: 'gear_factory', 11: 'starlight_forest', 12: 'final_castle', 13: 'crown_chamber', title: 'title', results: 'results' };
  let musicEl = null, musicWant = null, musicOff = false;
  G.music = key => {
    const tr = TRACK[key]; if (!tr) return;
    if (musicWant === tr && musicEl) { if (musicEl.paused && !musicOff && !muted) musicEl.play().catch(() => { }); return; }
    musicWant = tr;
    if (musicEl) { musicEl.pause(); }
    musicEl = new Audio('audio/bgm/' + tr + '.mp3'); musicEl.loop = true; musicEl.volume = 0.22;
    if (!musicOff && !muted) musicEl.play().catch(() => { });
  };
  G.musicStop = () => { if (musicEl) musicEl.pause(); musicWant = null; };
  // 소리 단계: 0 모두 켬 · 1 음악 끔 · 2 모두 끔
  G.soundLevel = () => muted ? 2 : (musicOff ? 1 : 0);
  G.cycleSound = () => {
    const lv = (G.soundLevel() + 1) % 3;
    musicOff = lv >= 1; muted = lv === 2;
    if (musicEl) { if (musicOff) musicEl.pause(); else musicEl.play().catch(() => { }); }
    try { localStorage.setItem('cq_sound', lv); } catch (e) { }
    return lv;
  };
  try { const lv = +localStorage.getItem('cq_sound') || 0; musicOff = lv >= 1; muted = lv === 2; } catch (e) { }
})();
