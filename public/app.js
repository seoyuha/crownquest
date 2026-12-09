/* 꼬마 왕관 원정대 — 학생 화면
   © 2026 seoyuha · 무단 복제·재가공·재배포 금지 */
(function () {
  'use strict';
  const { TS, PHYS, WORLDS, STAGES, SIGNALS, CHAR_COLORS } = CQ;
  const G = CQG;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const qs = new URLSearchParams(location.search);
  const IS_TEACHER = qs.has('teacher'), IS_TV = qs.has('tv');
  const socket = io({ transports: ['websocket', 'polling'] });
  window.CQS = socket;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.esc = esc;

  function show(id) { ['title', 'login', 'lobby', 'game', 'teacher', 'tv'].forEach(s => $('#' + s).classList.toggle('hide', s !== id)); $('#bg').classList.add('hide'); $('#foot').classList.toggle('hide', id === 'game' || id === 'tv'); }
  window.CQshow = show;

  // ---------------- 장면 그리기 (학생·교사 관전·TV 공용) ----------------
  // V: {L, layer, dyn, anim:{}, boxes, players:[{num,x,y,f,c,pose,conn,esc,carry,name,sig}], seqWord(o), choiceOpt(o), me, seqInfo, choiceInfo, world}
  const backdrops = {};
  function backdrop(world, w, h) { const k = world + ':' + w + 'x' + h; if (!backdrops[k]) backdrops[k] = G.buildBackdrop(world, w, h); return backdrops[k]; }
  function renderScene(ctx, cw, ch, dpr, V, cam, t, opts) {
    opts = opts || {};
    const L = V.L;
    const s = cam.s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const bgi = G.I('bg_' + L.world);
    if (bgi) {
      const W = cw * dpr, H = ch * dpr, k = Math.max(W * 1.15 / bgi.naturalWidth, H / bgi.naturalHeight);
      const bw = bgi.naturalWidth * k, bh = bgi.naturalHeight * k;
      const maxPan = Math.max(0, bw - W), span = Math.max(1, L.W * TS - cw / s);
      ctx.drawImage(bgi, -maxPan * Math.min(1, Math.max(0, cam.x / span)), (H - bh) / 2, bw, bh);
      ctx.fillStyle = 'rgba(8,11,14,.38)'; ctx.fillRect(0, 0, W, H);
    } else {
      ctx.drawImage(backdrop(L.world, Math.max(64, Math.round(cw * dpr / 4)), Math.max(64, Math.round(ch * dpr / 4))), 0, 0, cw * dpr, ch * dpr);
      G.drawSilhouette(ctx, L.world, cam.x, cw * dpr, ch * dpr, dpr * Math.max(1, s / 2));
    }
    const k = s * dpr;
    ctx.setTransform(k, 0, 0, k, -Math.round(cam.x * k), -Math.round(cam.y * k));
    G.drawWorld(ctx, V, t);
    const torches = G.torchPositions(L);
    torches.forEach(q => G.drawTorch(ctx, q, t));
    // 캐릭터
    const list = V.players.slice().sort((a, b) => (a.num === V.me) - (b.num === V.me));
    list.forEach(p => G.drawPlayer(ctx, p, t));
    // 학생 시야: 전방은 넓게, 후방은 좁게. 벽과 닫힌 쇠창살은 빛 차단.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const toS = (x, y) => [x * k - Math.round(cam.x * k), y * k - Math.round(cam.y * k)];
    const dark = !IS_TEACHER && !IS_TV && V.dark && V.me != null;
    const me = V.players.find(p => p.num === V.me && !p.esc);
    const gates = new Set();
    if (dark) L.objs.forEach(o => { if (o.t === 'gate' && !(V.dyn?.gates || {})[o.key]) (o.cells || []).forEach(c => gates.add(c.x + ',' + c.y)); });
    const blocked = (x, y) => {
      const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
      if (tx < 0 || ty < 0 || tx >= L.W || ty >= L.H) return true;
      const tile = L.tiles[ty][tx];
      return (tile >= 1 && tile <= 4) || tile === 7 || tile === 8 || gates.has(tx + ',' + ty);
    };
    // 짧은 간격으로 벽을 찾고 벽 표면만 약간 밝혀 윤곽을 보이게 한다.
    const reach = (x, y, dx, dy, r) => {
      for (let n = 2; n < r; n += 2) if (blocked(x + dx * n, y + dy * n)) return Math.min(r, n + 2);
      return r;
    };
    const vs = V.vision || 1;
    const VB = 58 * vs, VF = 118 * vs; // 1·2라운드: 뒤쪽 58px, 앞쪽 최대 176px → 마지막 라운드 75%
    const visible = (x, y, radiusFactor = 1) => {
      if (!dark) return true;
      if (!me) return false;
      const ox = me.x + PHYS.W / 2, oy = me.y + PHYS.H / 2;
      const dx = x - ox, dy = y - oy, dist = Math.hypot(dx, dy);
      if (dist < 1) return true;
      const forward = Math.max(0, dx / dist * (me.f < 0 ? -1 : 1));
      const r = (VB + VF * Math.pow(forward, 1.6)) * radiusFactor;
      return dist <= r && reach(ox, oy, dx / dist, dy / dist, dist) >= dist;
    };
    const lit = (x, y) => visible(x, y, 0.9);
    if (dark) {
      const W = ctx.canvas.width, Hh = ctx.canvas.height;
      let dc = ctx.canvas._dark; if (!dc) dc = ctx.canvas._dark = document.createElement('canvas');
      if (dc.width !== W || dc.height !== Hh) { dc.width = W; dc.height = Hh; }
      const d = dc.getContext('2d');
      d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, Hh);
      d.fillStyle = 'rgba(3,5,8,' + (V.dark > 0.5 ? V.dark : .86) + ')'; d.fillRect(0, 0, W, Hh);
      d.globalCompositeOperation = 'destination-out';
      function light(x, y, radius, alpha, face, torchFrame) {
        const [sx, sy] = toS(x, y), R = radius * k;
        if (sx < -R || sy < -R || sx > W + R || sy > Hh + R) return;
        d.save(); d.beginPath();
        for (let i = 0; i <= 128; i++) {
          const a = i * Math.PI * 2 / 128, dx = Math.cos(a), dy = Math.sin(a);
          const directional = face ? (VB + VF * Math.pow(Math.max(0, dx * face), 1.6)) / (VB + VF) : 1;
          const r = reach(x, y, dx, dy, radius * directional);
          const px = sx + dx * r * k, py = sy + dy * r * k;
          if (i === 0) d.moveTo(px, py); else d.lineTo(px, py);
        }
        d.closePath(); d.clip();
        const gr = d.createRadialGradient(sx, sy, 0, sx, sy, R);
        gr.addColorStop(0, 'rgba(0,0,0,' + alpha + ')');
        gr.addColorStop(.28, 'rgba(0,0,0,' + alpha + ')');
        gr.addColorStop(.68, 'rgba(0,0,0,' + alpha * .72 + ')');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = gr; d.fillRect(sx-R, sy-R, R*2, R*2);
        if (torchFrame) {
          // Reuse the original four amber glow frames inside the same wall-clipped polygon.
          const im = G.I('torch_0' + torchFrame.frame);
          if (im) {
            d.globalAlpha = .40;
            d.drawImage(im, sx-R, sy-R, R*2, R*2);
            d.globalAlpha = 1;
          }
        }
        d.restore();
      }
      if (me) {
        const ox = me.x + PHYS.W / 2, oy = me.y + PHYS.H / 2;
        light(ox, oy, VB, .97, 0);
        light(ox, oy, VB + VF, .99, me.f < 0 ? -1 : 1);
        // 장치는 플레이어가 발견할 수 있는 위치에서만 자체 발광.
        const glow = (x,y,r) => { if (visible(x,y)) light(x,y,r,.38 + .06*Math.sin(t*7+x),0); };
        L.crystals.forEach(c => glow(c.x*TS+9,c.y*TS+9,20));
        L.checkpoints.forEach(c => glow(c.x*TS+9,c.y*TS+6,24));
        L.objs.forEach(o => { if (o.t === 'term' || o.t === 'portal') glow(o.x*TS+9,o.y*TS+6,22); });
        if (L.exit) glow(L.exit.x*TS+9,L.exit.y*TS,26);
        // 친구·AI는 자기 주변을 작게 밝혀 어디 있는지 알 수 있다.
        V.players.forEach(p => { if (p.num !== V.me && !p.esc) light(p.x + PHYS.W / 2, p.y + PHYS.H / 2, 30, .8, 0); });
        // Only discovered torches emit light; never reveal rooms through walls.
        torches.forEach(q => {
          if (!visible(q.x,q.y)) return;
          const frame = Math.floor(t*8+q.x*.13)%4;
          const pulse = Math.sin(t*5+q.x*.19)*2 + Math.sin(t*11+q.y)*1.2;
          light(q.x,q.y,29+pulse,.42,0,{frame});
        });
      }
      d.globalCompositeOperation = 'source-over';
      ctx.drawImage(dc, 0, 0);
    }
    const fs = Math.max(11, Math.min(18, 4.2 * s)) * dpr;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const label = (txt, x, y, fg, bg, size) => {
      ctx.font = '600 ' + (size || fs) + 'px system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      const px = window.CQPixelIcons;
      const token = px && px.keys.find(k => txt.startsWith(k + ' '));
      const im = token && G.I(px.icons[token]);
      const message = im ? txt.slice(token.length).trimStart() : txt;
      const ih = (size || fs) * 1.05, iw = im ? ih + 4 * dpr : 0;
      const w = ctx.measureText(message).width + iw + 10 * dpr, h = (size || fs) + 6 * dpr;
      ctx.fillStyle = bg || 'rgba(9,13,18,.8)'; ctx.fillRect(x - w / 2, y - h + 2 * dpr, w, h);
      if (im) ctx.drawImage(im, x - w / 2 + 5 * dpr, y - ih - 2 * dpr, ih, ih);
      ctx.fillStyle = fg || '#fff'; ctx.fillText(message, x + iw / 2, y - 2 * dpr);
    };
    const dyn = V.dyn || {};
    if (!opts.small) {
      // 순서 스위치 낱말 · 선택 발판 · 영어 장치 이름
      L.objs.forEach(o => {
        if (!lit(o.x * TS + 9, o.y * TS + 9)) return;
        if (o.t === 'seq' && V.seqInfo && V.seqInfo[o.id]) {
          const wi = V.seqWord(o); const sq = (dyn.seq || {})[o.id] || {};
          const lit = sq.done || (wi >= 0 && wi < (sq.idx || 0));
          const [sx, sy] = toS(o.x * TS + 9, o.y * TS + 8);
          label(V.seqInfo[o.id].words[wi] || '?', sx, sy, lit ? '#3a2416' : '#fff', lit ? '#ffd23e' : 'rgba(58,36,22,.88)');
        } else if (o.t === 'choice' && V.choiceInfo && V.choiceInfo[o.id]) {
          const oi = V.choiceOpt(o); const [sx, sy] = toS(o.x * TS + 9, o.y * TS + 6);
          label(V.choiceInfo[o.id].opts[oi] || '?', sx, sy, '#fff', ['#b8303c', '#2462b8', '#2a8a42', '#b88a10'][oi % 4]);
        } else if (o.t === 'term') {
          const [sx, sy] = toS(o.x * TS + 9, o.y * TS + 2);
          const solved = o.kind === 'code' ? (dyn.code || {})[o.id] : o.kind === 'crown' ? (dyn.crown || {})[V.me] : (dyn.solved || {})[o.id];
          label((solved ? '✅ ' : G.TERM_ICON[o.kind] + ' ') + G.TERM_KO[o.kind], sx, sy, solved ? '#b8ffcc' : '#ffe9a8');
        } else if (o.t === 'pad') {
          const [sx, sy] = toS(o.x * TS + 9, o.y * TS - 2);
          label('📦 상자 스위치', sx, sy, '#ffe9a8', null, fs * 0.8);
        }
      });
      // 선택 발판 문제판
      if (V.choiceInfo) Object.entries(V.choiceInfo).forEach(([id, ch]) => {
        const pads = L.objs.filter(o => o.t === 'choice' && o.id === id); if (!pads.length) return;
        const mx = pads.reduce((a, o) => a + o.x, 0) / pads.length * TS + 9, my = Math.min(...pads.map(o => o.y)) * TS - 26;
        if (!lit(mx, my)) return;
        const [sx, sy] = toS(mx, my);
        label(ch.prompt, sx, sy, (dyn.choice || {})[id] ? '#b8ffcc' : '#fff', 'rgba(28,35,40,.92)', fs * 1.05);
      });
      // 표지판 (가까울 때)
      if (V.mePos) L.signs.forEach(sg => {
        const dx = Math.abs(sg.x * TS + 9 - V.mePos.x), dy = Math.abs(sg.y * TS - V.mePos.y);
        if (dx < 50 && dy < 40 && lit(sg.x * TS + 9, sg.y * TS + 9)) { const [sx, sy] = toS(sg.x * TS + 9, sg.y * TS - 26); label('💬 ' + sg.text, sx, sy, '#3a2416', 'rgba(255,240,200,.95)', fs * 0.95); }
      });
    }
    // 이름표·신호
    list.forEach(p => {
      if (p.esc) return;
      const [sx, sy] = toS(p.x + PHYS.W / 2, p.y - (p.carry ? 18 : 10));
      if (!opts.noNames) label((p.num === V.me ? '▼ ' : '') + (p.name || ''), sx, sy, p.num === V.me ? '#ffd23e' : '#fff', 'rgba(9,13,18,.65)', fs * (opts.small ? 0.9 : 0.85));
      if (p.sig && p.sig.until > performance.now()) {
        const sig = SIGNALS.find(z => z.id === p.sig.id);
        if (sig) label(sig.icon + ' ' + sig.ko, sx, sy - fs * 1.4, '#3a2416', '#fff2a8', fs);
      }
    });
  }
  window.CQrender = renderScene;
  function makeView(L) {
    const V = { L, layer: G.buildLevel(L), dyn: {}, anim: {}, boxes: [], players: [], me: null, seqInfo: null, choiceInfo: null };
    V.seqWord = o => { const si = V.seqInfo && V.seqInfo[o.id]; return si ? (si.padWord[o.uid] ?? -1) : -1; };
    V.choiceOpt = o => { const ci = V.choiceInfo && V.choiceInfo[o.id]; return ci ? (ci.padOpt[o.uid] ?? 0) : 0; };
    return V;
  }
  window.CQmakeView = makeView;
  function fitCam(L, cw, ch) {
    const s = Math.max(1.2, Math.min(ch / ((L.H - 0.6) * TS), cw / (13 * TS)));
    return { s, vw: cw / s, vh: ch / s };
  }
  window.CQfitCam = fitCam;

  // ---------------- 첫 화면 배경 ----------------
  const bg = $('#bg'), bgx = bg.getContext('2d');
  let bgT = 0, bgOn = true;
  function bgLoop(ts) {
    if (!bgOn) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (bg.width !== innerWidth * dpr) { bg.width = innerWidth * dpr; bg.height = innerHeight * dpr; }
    bgT = ts / 1000;
    bgx.imageSmoothingEnabled = false;
    bgx.drawImage(backdrop(12, Math.round(bg.width / 4), Math.round(bg.height / 4)), 0, 0, bg.width, bg.height);
    G.drawSilhouette(bgx, 12, bgT * 30, bg.width, bg.height, dpr * 1.6);
    // 걸어가는 왕관 친구들
    const k = 3 * dpr;
    for (let i = 0; i < 8; i++) {
      const x = ((bgT * 26 + i * 70) % (bg.width / k + 80)) - 40;
      const y = bg.height / k - 34 - (Math.abs(Math.sin(bgT * 5 + i)) * 6);
      const spr = G.charSprite(i, 'run', Math.floor(bgT * 8 + i) % 2, 1);
      bgx.drawImage(spr, Math.round(x * k), Math.round(y * k), 24 * k, 26 * k);
    }
    bgx.fillStyle = '#141a1d'; bgx.fillRect(0, bg.height - 9 * k, bg.width, 9 * k);
    bgx.fillStyle = '#343b3c'; bgx.fillRect(0, bg.height - 9 * k, bg.width, 2 * k);
    requestAnimationFrame(bgLoop);
  }

  // ---------------- 학생 로그인 ----------------
  const ST = { cls: null, num: null, token: localStorage.getItem('cq_token'), name: '' };
  function loginErr(t) { $('#loginErr').textContent = t || ''; }
  $('#goStudent').onclick = () => { G.unlockAudio(); G.music('title'); show('login'); buildLogin(); };
  $('#goTeacher').onclick = () => { location.search = '?teacher'; };
  $$('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));
  function buildLogin() {
    loginErr('');
    socket.emit('classes', list => {
      const box = $('#clsBtns'); box.innerHTML = '';
      list.forEach(c => {
        const b = document.createElement('button'); b.className = 'btn clsbtn'; b.textContent = c.label;
        b.onclick = () => { ST.cls = c.id; localStorage.setItem('cq_cls', c.id); $$('.clsbtn').forEach(x => x.classList.toggle('on', x === b)); $('#stNick').classList.remove('hide'); setTimeout(() => $('#nick').focus(), 50); };
        box.appendChild(b);
        if (c.id === localStorage.getItem('cq_cls')) { ST.cls = c.id; b.classList.add('on'); $('#stNick').classList.remove('hide'); }
      });
      $('#nick').value = localStorage.getItem('cq_nick') || '';
    });
  }
  $('#nick').addEventListener('keydown', e => { if (e.key === 'Enter') $('#doNick').click(); });
  $('#doNick').onclick = () => {
    if (!ST.cls) return loginErr('반을 먼저 골라 주세요.');
    const nick = $('#nick').value.trim();
    if (!nick) return loginErr('별명을 써 주세요.');
    socket.emit('acct:nick', { cls: ST.cls, nick, token: ST.token }, r => {
      if (!r || r.err) return loginErr(r ? r.err : '오류');
      localStorage.setItem('cq_nick', r.name);
      ST.token = r.token; localStorage.setItem('cq_token', r.token); joinGame();
    });
  };
  $('#lbOut').onclick = () => { localStorage.removeItem('cq_token'); ST.token = null; location.reload(); };

  function joinGame() {
    socket.emit('join', { token: ST.token }, r => {
      if (!r || r.err) { localStorage.removeItem('cq_token'); ST.token = null; show('title'); return; }
      ST.cls = r.cls; ST.num = r.num; ST.name = r.name;
      $('#lbTitle').textContent = r.label + ' 대기실';
      $('#lbName').textContent = r.name;
      G.drawCharIcon($('#lbMe'), (r.num - 1) % 8, 'win');
      $('#lbTeam').textContent = r.team ? '👑 ' + r.team.name + ' 팀' : '';
      onRoom(r.room);
      if (!GAME.active) show('lobby');
    });
  }
  socket.on('connect', () => { if (ST.token && !IS_TEACHER && !IS_TV && ST.joinedOnce) joinGame(); });
  socket.on('team', t => { $('#lbTeam').textContent = '👑 ' + t.name + ' 팀'; $('#lbMsg').textContent = '팀이 정해졌어요! 선생님이 시작하면 출발해요.'; });
  socket.on('wait', w => {
    $('#lbTeam').textContent = w.manual ? '' : '⏳ 새 팀 기다리는 중';
    $('#lbMsg').textContent = w.manual ? '선생님이 팀을 정해 줄 거예요. 잠깐만 기다려요!'
      : '늦게 온 친구가 ' + w.need + '명 모이면 새 팀으로 출발해요! (지금 ' + w.count + '명) 선생님이 바로 팀에 넣어 줄 수도 있어요.';
    if (GAME.active) { GAME.active = false; show('lobby'); }
  });
  socket.on('kicked', m => { alert(m); localStorage.removeItem('cq_token'); location.href = location.pathname; });
  socket.on('room', onRoom);
  function onRoom(rm) {
    if (!rm) return;
    $('#paused').classList.toggle('hide', rm.status !== 'paused');
    if (rm.status === 'lobby' && GAME.active) { GAME.active = false; show('lobby'); }
  }

  // ---------------- 게임 상태 ----------------
  const GAME = { active: false };
  window.CQGAME = GAME;
  const cv = $('#cv'), cx = cv.getContext('2d');
  const input = { left: false, right: false, jump: false, jumpPressed: false };
  let snaps = [], lastSnapAt = 0;
  socket.on('stage', info => {
    ST.joinedOnce = true;
    const st = STAGES.find(s => s.id === info.id);
    const L = CQ.parseStage(st);
    const V = makeView(L);
    V.me = info.me; V.seqInfo = info.seq; V.choiceInfo = info.choice;
    Object.assign(GAME, {
      active: true, info, st, L, V, roster: info.roster, clues: info.clues, hints: info.hints,
      me: { x: info.me_pos.x, y: info.me_pos.y, vx: 0, vy: 0, f: 1, onGround: false, c: (info.roster.find(r => r.num === info.me) || {}).c || 0 },
      boxes: info.boxes.map(b => Object.assign({}, b)), boxTarget: {}, sendT: 0, portalCd: 0, dead: 0, sig: {}, t0: performance.now(), elapsedBase: 0, footstepAt: 0
    });
    V.boxes = GAME.boxes;
    snaps = [];
    GAME.ov = buildOverlay(L);
    $('#result').classList.add('hide'); closeQ(true);
    const W0 = WORLDS[st.world];
    $('#hW').textContent = (st.world === 13 ? '종합' : 'UNIT ' + st.world) + ' · ' + W0.name + '  ' + (info.idx + 1) + '/' + info.total;
    $('#hN').textContent = st.name;
    $('#hClue').classList.toggle('hide', !Object.keys(info.clues || {}).length);
    buildSignals(info.signals);
    show('game'); bgOn = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    resize();
    showIntro(st);
    G.music(st.world);
    G.sfx('door');
  });
  function showIntro(st) {
    $$('.stagecard,.count').forEach(e => e.remove());
    const g = $('#game');
    const card = document.createElement('div'); card.className = 'stagecard';
    card.innerHTML = '<img src="img/g/stage_' + (st.id === 'final' ? 'final' : st.id) + '.png" alt=""><div>' + esc((st.world === 13 ? '최종 도전 · ' : 'UNIT ' + st.world + ' · ') + st.name) + '</div>';
    g.appendChild(card);
    GAME.lockUntil = performance.now() + 3400;
    setTimeout(() => card.remove(), 1500);
    ['count_3', 'count_2', 'count_1', 'count_go'].forEach((n, i) => setTimeout(() => {
      $$('.count').forEach(e => e.remove());
      if (!GAME.active) return;
      const c = document.createElement('div'); c.className = 'count'; c.innerHTML = '<img src="img/g/rt_' + n + '.png" alt="">';
      g.appendChild(c); G.sfx(n === 'count_go' ? 'go' : 'count');
      setTimeout(() => c.remove(), n === 'count_go' ? 600 : 460);
    }, 1500 + i * 480));
  }
  socket.on('disconnect', () => { if (!IS_TEACHER && !IS_TV && ST.token) { $('#netimg').src = 'img/g/rt_reconnecting.png'; $('#netmsg').classList.remove('hide'); } });
  socket.on('connect', () => { $('#netmsg').classList.add('hide'); });
  socket.on('dyn', d => {
    if (!GAME.active) return;
    const prev = GAME.V.dyn || {};
    GAME.V.dyn = d; GAME.dyn = d;
    if (prev.cp !== d.cp && d.cp >= 0) { }
  });
  socket.on('snap', s => { if (!GAME.active) return; s.at = performance.now(); snaps.push(s); if (snaps.length > 30) snaps.shift(); lastSnapAt = s.at; GAME.elapsedBase = s.t; GAME.elapsedAt = s.at; });
  socket.on('toast', d => toast(d.text, d.kind));
  socket.on('sfx', n => G.sfx(n));
  socket.on('tp', d => { if (GAME.me) { GAME.me.x = d.x; GAME.me.y = d.y; GAME.me.vx = GAME.me.vy = 0; } });
  socket.on('hints', n => { GAME.hints = n; });
  socket.on('limit', n => { if (GAME.info) GAME.info.limit = n; });
  socket.on('buzz', d => { G.sfx('buzz'); if (d && d.text) toast('❌ ' + d.text); });
  socket.on('ding', () => G.sfx('ding'));
  socket.on('signal', d => { GAME.sig[d.from] = { id: d.id, until: performance.now() + 2600 }; G.sfx('signal'); });
  socket.on('cleared', showResult);
  socket.on('final', showFinal);

  function buildOverlay(L) {
    const ov = L.tiles.map(r => r.map(() => null));
    L.objs.forEach(o => { if (o.cells) o.cells.forEach(c => { ov[c.y][c.x] = o; }); });
    return ov;
  }
  function solidAt(tx, ty, landing) {
    const L = GAME.L;
    if (tx < 0 || tx >= L.W) return 1;
    if (ty < 0) ty = 0;
    if (ty >= L.H) return 0;
    const t = L.tiles[ty][tx];
    if (t >= 1 && t <= 4) return 1;
    const o = GAME.ov[ty][tx];
    if (o) { const open = (GAME.dyn && GAME.dyn.gates || {})[o.key]; if (o.t === 'gate' && !open) return 1; if (o.t === 'bridge' && open) return 1; }
    if (t === 5) return landing ? 5 : 0;
    return 0;
  }
  function tileAt(tx, ty) { const L = GAME.L; return (L.tiles[ty] || [])[tx] || 0; }

  // 다른 친구 위치 (100ms 늦게 부드럽게)
  function interp(now) {
    const rt = now - 110;
    let a = null, b = null;
    for (let i = snaps.length - 1; i >= 0; i--) { if (snaps[i].at <= rt) { a = snaps[i]; b = snaps[i + 1] || snaps[i]; break; } }
    if (!a) { a = b = snaps[0]; }
    if (!a) return { players: {}, boxes: {} };
    const k = b === a ? 0 : Math.min(1, (rt - a.at) / (b.at - a.at));
    const P = {}, B = {};
    const bmap = {}; b.p.forEach(p => { bmap[p[0]] = p; });
    a.p.forEach(p => { const q = bmap[p[0]] || p; P[p[0]] = { x: p[1] + (q[1] - p[1]) * k, y: p[2] + (q[2] - p[2]) * k, vx: q[3], vy: q[4], f: q[5], a: q[6], c: q[7], conn: q[8] }; });
    const bb = {}; b.b.forEach(x => { bb[x[0]] = x; });
    a.b.forEach(x => { const y = bb[x[0]] || x; B[x[0]] = { x: x[1] + (y[1] - x[1]) * k, y: x[2] + (y[2] - x[2]) * k }; });
    return { players: P, boxes: B };
  }

  // ---------------- 반복 ----------------
  let last = performance.now(), acc = 0, prevOthers = {};
  function loop(now) {
    requestAnimationFrame(loop);
    if (!GAME.active || $('#game').classList.contains('hide')) { last = now; return; }
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    const I = interp(now);
    const latest = snaps[snaps.length - 1];
    // 상자 (최신 + 보간)
    if (latest) latest.b.forEach(x => { const bx = GAME.boxes.find(b => b.id === x[0]); if (bx) { const ib = I.boxes[x[0]] || { x: x[1], y: x[2] }; bx.x = ib.x; bx.y = ib.y; } });
    const dyn = GAME.dyn || {};
    const me = GAME.me, myNum = GAME.info.me;
    const escaped = (dyn.esc || []).includes(myNum);
    const qOpen = !$('#qwrap').classList.contains('hide') || !$('#result').classList.contains('hide');
    const paused = !$('#paused').classList.contains('hide');
    // 친구 머리(올라설 수 있음)
    const heads = [];
    Object.entries(I.players).forEach(([n, p]) => { n = +n; if (n === myNum || !p.conn || (dyn.esc || []).includes(n)) return; heads.push({ id: n, x: p.x, y: p.y }); });
    me.heavy = !!(GAME.L.heavyKey && dyn.key && dyn.key.st === 'held' && dyn.key.h === myNum && !dyn.assist);
    const env = { solidAt, tileAt, boxes: GAME.boxes.map(b => ({ id: b.id, x: b.x, y: b.y })), heads, plats: [] };
    acc += dt;
    const STEP = 1 / 60;
    const serverT = () => (GAME.elapsedBase || 0) + (GAME.elapsedAt ? (performance.now() - GAME.elapsedAt) / 1000 : 0);
    GAME.simT = GAME.simT == null ? serverT() : GAME.simT;
    while (acc >= STEP) {
      // 움직이는 발판: 서버 시간에 맞춰 위치 계산(조금씩 맞춰 감)
      const st0 = GAME.simT; GAME.simT += STEP; GAME.simT += (serverT() - GAME.simT) * 0.05;
      env.plats = GAME.L.extras.filter(e => e.t === 'mplat').map(e => { const a = CQ.extraPos(e, st0), b = CQ.extraPos(e, GAME.simT); return { i: e.i, x: b.x, y: b.y, w: (e.w || 2) * TS, dx: b.x - a.x, vy: b.y - a.y }; });
      if (me.standOn && me.standOn.startsWith('m:')) { const m = env.plats.find(q => 'm:' + q.i === me.standOn); if (m) { if (!CQ.rectHitsSolid(me.x + m.dx, me.y, PHYS.W, PHYS.H, env)) me.x += m.dx; me.y += m.vy; } }
      acc -= STEP;
      if (escaped || paused) { me.vx = 0; continue; }
      const inp = qOpen || GAME.dead > 0 || (GAME.lockUntil && now < GAME.lockUntil) ? { left: false, right: false, jump: false, jumpPressed: false } : input;
      const wasGround = me.onGround;
      const beforeX = me.x;
      const jumpMul = dyn.assist ? 1.12 : 1;
      const oldJ = PHYS.JUMP; PHYS.JUMP = oldJ * jumpMul;
      // 친구 머리 위에 있으면 같이 움직임
      if (me.standOn && me.standOn.startsWith('p:')) {
        const fid = +me.standOn.slice(2); const fp = I.players[fid], pp = prevOthers[fid];
        if (fp && pp) { const dx = fp.x - pp.x; if (Math.abs(dx) < 6) CQ.rectHitsSolid(me.x + dx, me.y, PHYS.W, PHYS.H, env) || (me.x += dx); }
      }
      CQ.stepPlayer(me, inp, STEP, env);
      PHYS.JUMP = oldJ;
      if (inp.jumpPressed && me.vy < 0 && wasGround) G.sfx('jump');
      if (wasGround && me.onGround && !me.pushing && !qOpen && GAME.dead <= 0 && Math.abs(me.x - beforeX) > 0.12 && (inp.left || inp.right) && now >= (GAME.footstepAt || 0)) {
        GAME.footstepAt = now + 270; G.sfx('footstep');
      }
      input.jumpPressed = false;
      if (GAME.dead > 0) { GAME.dead -= STEP; if (GAME.dead <= 0) respawn(); }
      else { checkHazards(me); checkExtras(me); }
      GAME.portalCd = Math.max(0, GAME.portalCd - STEP);
      checkPortal(me);
    }
    prevOthers = I.players;
    // 위치 보내기 (15Hz)
    GAME.sendT -= dt;
    if (GAME.sendT <= 0 && !escaped) {
      GAME.sendT = 1 / 15;
      const pose = poseOf(me);
      socket.emit('pos', [Math.round(me.x * 10) / 10, Math.round(me.y * 10) / 10, Math.round(me.vx), Math.round(me.vy), me.f, pose, me.pushing || 0, me.pushBox == null ? -1 : me.pushBox]);
    }
    // 그리기 목록
    const V = GAME.V;
    const names = {}; GAME.roster.forEach(r => { names[r.num] = r.name; });
    const players = [];
    Object.entries(I.players).forEach(([n, p]) => {
      n = +n; if (n === myNum) return;
      players.push({ num: n, ai: n >= 9000, x: p.x, y: p.y, vy: p.vy, f: p.f, c: p.c, pose: POSES[p.a] || 'idle', conn: !!p.conn, esc: (dyn.esc || []).includes(n), carry: dyn.key && dyn.key.st === 'held' && dyn.key.h === n, name: names[n], sig: GAME.sig[n] });
    });
    players.push({ num: myNum, x: me.x, y: me.y, vy: me.vy, f: me.f, c: me.c, pose: POSES[poseOf(me)], conn: true, esc: escaped, carry: dyn.key && dyn.key.st === 'held' && dyn.key.h === myNum, name: names[myNum], sig: GAME.sig[myNum], blinkInv: GAME.dead > 0 });
    V.players = players; V.mePos = { x: me.x, y: me.y }; V.time = GAME.simT || 0; V.springAt = GAME.springAt || {};
    if (GAME.info.dark !== false) {
      // 1·2라운드는 86%, 그 뒤로 마지막 라운드 93%까지 조금씩 진해진다 (완전히 깜깜하진 않게).
      const ix = GAME.info.idx || 0, tot = Math.max(3, GAME.info.total || 19);
      const r = ix <= 1 ? 0 : Math.min(1, (ix - 1) / (tot - 2));
      V.dark = 0.86 + 0.07 * r;
      V.vision = 1 - 0.25 * r; // 1·2라운드 100% → 마지막 75%
    } else { V.dark = 0; V.vision = 1; }
    // 카메라
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = cv.clientWidth, ch = cv.clientHeight;
    const fc = fitCam(GAME.L, cw, ch);
    let focus = me;
    if (escaped) { const others = players.filter(p => !p.esc && p.conn); if (others.length) focus = others[0]; }
    const tx = focus.x + PHYS.W / 2 - fc.vw / 2, ty = focus.y - fc.vh * 0.55;
    const maxX = Math.max(0, GAME.L.W * TS - fc.vw), maxY = Math.max(0, GAME.L.H * TS - fc.vh);
    GAME.cam = GAME.cam || { x: tx, y: ty };
    GAME.cam.x += (Math.max(0, Math.min(maxX, tx)) - GAME.cam.x) * Math.min(1, dt * 8);
    GAME.cam.y += (Math.max(0, Math.min(maxY, ty)) - GAME.cam.y) * Math.min(1, dt * 6);
    if (GAME.L.W * TS < fc.vw) GAME.cam.x = (GAME.L.W * TS - fc.vw) / 2;
    if (GAME.L.H * TS < fc.vh) GAME.cam.y = (GAME.L.H * TS - fc.vh);
    renderScene(cx, cw, ch, dpr, V, { x: GAME.cam.x, y: GAME.cam.y, s: fc.s }, now / 1000, {});
    if (GAME.dead > 0) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = 'rgba(255,60,80,' + (GAME.dead * 0.5) + ')'; cx.fillRect(0, 0, cv.width, cv.height); }
    updateHud(dyn, escaped);
    updateAction(dyn, I);
  }
  const POSES = ['idle', 'run', 'jump', 'fall', 'push'];
  function poseOf(p) { if (p.pushing) return 4; if (!p.onGround) return p.vy < 0 ? 2 : 3; return Math.abs(p.vx - (p.convV || 0)) > 10 ? 1 : 0; }

  function checkHazards(p) {
    const L = GAME.L;
    if (p.y > L.H * TS + 30) return die();
    const x0 = Math.floor((p.x + 3) / TS), x1 = Math.floor((p.x + PHYS.W - 3) / TS), ty = Math.floor((p.y + PHYS.H - 3) / TS);
    for (let x = x0; x <= x1; x++) if (tileAt(x, ty) === 6) return die();
  }
  // 스프링(밟으면 높이 튀어 오름) · 톱날(닿으면 체크포인트로)
  function checkExtras(p) {
    const cx = p.x + PHYS.W / 2, fy = p.y + PHYS.H;
    for (const e of GAME.L.extras) {
      if (e.t === 'spring') {
        if (p.onGround && cx > e.x * TS && cx < e.x * TS + TS && Math.abs(fy - (e.y + 1) * TS) < 4) { p.vy = -PHYS.SPRING; p.onGround = false; p.jumped = false; GAME.springAt = GAME.springAt || {}; GAME.springAt[e.i] = performance.now(); G.sfx('jump'); G.sfx('portal'); }
        else if (!p.onGround && p.vy > 0 && cx > e.x * TS && cx < e.x * TS + TS && fy > (e.y + 1) * TS - 8 && fy <= (e.y + 1) * TS + 2) { p.y = (e.y + 1) * TS - 8 - PHYS.H; p.vy = -PHYS.SPRING; GAME.springAt = GAME.springAt || {}; GAME.springAt[e.i] = performance.now(); G.sfx('jump'); }
      } else if (e.t === 'saw') {
        const q = CQ.extraPos(e, GAME.simT || 0), sx = q.x + 9, sy = q.y + 10;
        const nx = Math.max(p.x, Math.min(sx, p.x + PHYS.W)), ny = Math.max(p.y, Math.min(sy, p.y + PHYS.H));
        if ((nx - sx) ** 2 + (ny - sy) ** 2 < 7 * 7) return die();
      }
    }
  }
  function die() { if (GAME.dead > 0) return; GAME.dead = 0.6; G.sfx('hurt'); }
  function respawn() {
    const L = GAME.L, dyn = GAME.dyn || {};
    let x = L.spawn.x, y = L.spawn.y;
    if (dyn.cp >= 0 && L.checkpoints[dyn.cp]) { x = L.checkpoints[dyn.cp].x; y = L.checkpoints[dyn.cp].y; }
    const i = GAME.roster.findIndex(r => r.num === GAME.info.me);
    GAME.me.x = x * TS + 3 + ((i % 4) - 1.5) * 8; GAME.me.y = (y + 1) * TS - PHYS.H - 0.01; GAME.me.vx = GAME.me.vy = 0;
  }
  function checkPortal(p) {
    if (GAME.portalCd > 0) return;
    const L = GAME.L;
    const ps = L.objs.filter(o => o.t === 'portal');
    for (const o of ps) {
      const cx0 = p.x + PHYS.W / 2, cy0 = p.y + PHYS.H / 2;
      if (cx0 > o.x * TS && cx0 < o.x * TS + TS && cy0 > o.y * TS - 6 && cy0 < o.y * TS + TS) {
        const other = ps.find(q => q.pair === o.pair && q !== o); if (!other) return;
        p.x = other.x * TS + 3; p.y = (other.y + 1) * TS - PHYS.H - 0.01; p.vx = 0; p.vy = 0;
        GAME.portalCd = 1.2; G.sfx('portal'); return;
      }
    }
  }

  // ---------------- HUD ----------------
  let hudKey = '';
  function updateHud(dyn, escaped) {
    const info = GAME.info;
    // 시간
    const el = (GAME.elapsedBase || 0) + (GAME.elapsedAt ? (performance.now() - GAME.elapsedAt) / 1000 : 0);
    let t = info.showLimit ? Math.max(0, info.limit - el) : el;
    const tt = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    const hT = $('#hT'); if (hT.textContent !== (info.showLimit ? '⏳ ' : '⏱ ') + tt) hT.textContent = (info.showLimit ? '⏳ ' : '⏱ ') + tt;
    hT.classList.toggle('low', info.showLimit && t < 30);
    const kr = dyn.kr || {};
    const k = JSON.stringify([dyn.q, dyn.conn, dyn.key, kr, dyn.door, dyn.esc]);
    if (k !== hudKey) {
      hudKey = k;
      const box = $('#hProg'); box.innerHTML = '';
      GAME.roster.forEach(r => {
        const n = (dyn.q || {})[r.num] || 0, per = kr.per || 1;
        const d = document.createElement('div'); d.className = 'chip' + (n >= per ? ' done' : '') + ((dyn.conn || []).includes(r.num) ? '' : ' off');
        if (r.ai) { const im = document.createElement('img'); im.src = 'img/g/ai_badge.png'; im.style.cssText = 'width:20px;height:20px;object-fit:contain'; d.appendChild(im); }
        else { const c = document.createElement('canvas'); c.width = 24; c.height = 26; G.drawCharIcon(c, r.c, n >= per ? 'win' : 'idle'); d.appendChild(c); } d.appendChild(document.createTextNode((r.ai ? 'AI' + (r.num - 8999) : Array.from(r.name || '').slice(0, 4).join('')) + ' ' + Math.min(n, 9) + '/' + per));
        box.appendChild(d);
      });
      const key = dyn.key || {};
      let ks = '';
      if (dyn.door) ks = '🚪 문 열림! 모두 문으로 (' + (dyn.esc || []).length + '/' + (dyn.conn || []).length + ')';
      else if (key.st === 'locked') ks = '🔒 열쇠 상자 · 영어 ' + (kr.total || 0) + '/' + (kr.need || 3) + (kr.each ? '' : ' · 모두 ' + (kr.per || 1) + '문제씩') + ((GAME.L.cageNeed || []).length ? (kr.cage ? ' · 장치 ✅' : ' · 장치 🔒') : '');
      else if (key.st === 'free') ks = '🗝️ 열쇠 상자가 열렸어요! 열쇠를 주워요';
      else if (key.st === 'held') ks = '🗝️ ' + ((GAME.roster.find(r => r.num === key.h) || {}).name || '') + ' 열쇠 보관 중 → 🚪';
      $('#hKey').textContent = ks;
      const doneN = GAME.roster.filter(r => ((dyn.q || {})[r.num] || 0) >= (kr.per || 1)).length;
      $('#hTeamSum').textContent = doneN + '/' + GAME.roster.length;
    }
    $('#escaped').classList.toggle('hide', !escaped);
    updateMission(dyn);
  }
  let missionKey = '';
  function updateMission(dyn) {
    const me = GAME.me, L = GAME.L;
    const near = (o, r) => Math.abs(o.x * TS - me.x) < r * TS && Math.abs(o.y * TS - me.y) < 6 * TS;
    let html = '';
    const seqO = L.objs.find(o => o.t === 'seq' && near(o, 12));
    const chO = L.objs.find(o => o.t === 'choice' && near(o, 10));
    const codeO = L.objs.find(o => o.t === 'term' && o.kind === 'code' && near(o, 10));
    if (seqO && GAME.V.seqInfo[seqO.id]) {
      const si = GAME.V.seqInfo[seqO.id], sq = (dyn.seq || {})[seqO.id] || {};
      if (sq.done) html = '✅ 순서 스위치 완성: <b>' + esc(si.words.join(' ')) + '</b>';
      else html = '⏳ 순서 스위치 — 이 뜻의 영어 문장을 낱말 발판 순서대로 밟아요!<div class="ko">"' + esc(si.ko) + '"</div><div class="words">' + si.words.map((w, i) => i < (sq.idx || 0) ? '<span class="lit">' + esc(w) + '</span>' : '<span>?</span>').join('') + (sq.idx > 0 ? ' <span style="background:none;border:0">⏱ ' + sq.t + '초</span>' : '') + '</div>';
    } else if (chO && GAME.V.choiceInfo[chO.id]) {
      const multi = Object.keys(GAME.V.choiceInfo).length > 1;
      const ci = GAME.V.choiceInfo[chO.id];
      html = (multi ? '🎨 색깔 문 — 두 문제의 정답 발판에 친구와 <b>동시에</b> 서 있어요!' : '🎨 선택 발판 — 빈칸에 맞는 낱말 발판 위에 1초 서 있어요.') + '<div style="font-weight:700;font-size:1.1em">' + esc(ci.prompt) + '</div><div class="ko">' + esc(ci.ko) + '</div>';
    } else if (codeO) {
      html = (dyn.code || {})[codeO.id] ? '✅ 공동 암호를 풀었어요!' : '🔐 공동 암호 — 📜 단서 수첩을 열고, 친구들과 단서를 모아 장치에서 정답을 골라요!';
    } else {
      html = esc(GAME.st.goal);
    }
    if (html !== missionKey) { missionKey = html; $('#mission').innerHTML = html; }
  }

  // ---------------- 행동 버튼 ----------------
  let actNow = null;
  function updateAction(dyn, I) {
    const me = GAME.me, L = GAME.L, myNum = GAME.info.me;
    let best = null;
    const d2 = (x, y) => Math.abs(x - (me.x + PHYS.W / 2)) + Math.abs(y - (me.y + PHYS.H / 2)) * 0.8;
    L.objs.forEach(o => {
      if (o.t === 'term') {
        const solved = o.kind === 'code' ? (dyn.code || {})[o.id] : o.kind === 'crown' ? (dyn.crown || {})[myNum] : (dyn.solved || {})[o.id];
        if (solved) return;
        const d = d2(o.x * TS + 9, o.y * TS + 9); if (d < 26 && (!best || d < best.d)) best = { d, kind: 'term', o, label: G.TERM_ICON[o.kind] + ' ' + G.TERM_KO[o.kind] };
      } else if (o.t === 'lever') {
        const d = d2(o.x * TS + 9, o.y * TS + 9); if (d < 24 && (!best || d < best.d)) best = { d, kind: 'lever', o, label: '🕹️ 레버' };
      }
    });
    L.crystals.forEach(c => { const d = d2(c.x * TS + 9, c.y * TS + 9); if (d < 24 && (!best || d < best.d)) best = { d, kind: 'crystal', o: c, label: '💎 문제 풀기' }; });
    if (dyn.key && dyn.key.st === 'held' && dyn.key.h === myNum) {
      const fr = Object.entries(I.players).some(([n, p]) => +n !== myNum && p.conn && Math.abs(p.x - me.x) < 28 && Math.abs(p.y - me.y) < 46 && !(dyn.esc || []).includes(+n));
      if (fr && (!best || best.d > 10)) best = { d: 0, kind: 'give', label: '🤝 열쇠 건네기' };
    }
    actNow = best;
    const b = $('#bA');
    if (best) { if (b.textContent !== best.label) b.textContent = best.label; b.style.display = 'flex'; }
    else b.style.display = 'none';
  }
  function doAction() {
    const a = actNow; if (!a) return;
    G.unlockAudio();
    if (a.kind === 'lever') socket.emit('act', { type: 'lever', oid: a.o.uid });
    else if (a.kind === 'give') socket.emit('act', { type: 'give' });
    else if (a.kind === 'crystal') requestQ({ kind: 'crystal' });
    else if (a.kind === 'term') requestQ({ kind: 'term', oid: a.o.uid, tkind: a.o.kind, id: a.o.id });
  }

  // ---------------- 문제 창 ----------------
  let Q = null;
  function requestQ(src) {
    if (Q) return;
    socket.emit('q:req', src, r => {
      if (!r || r.err) { if (r && r.err && r.err !== 'no') toast(r.err); return; }
      Q = { ...r, srcInfo: src, picked: [], done: false };
      renderQ();
    });
  }
  function closeQ(silent) {
    if (Q && !silent) socket.emit('q:close');
    Q = null; $('#qwrap').classList.add('hide');
  }
  function renderQ(fb) {
    const p = Q.pub, box = $('#qbox');
    $('#qwrap').classList.remove('hide');
    const devName = Q.dev ? G.TERM_ICON[Q.dev] + ' ' + G.TERM_KO[Q.dev] : '💎 영어 수정';
    let h = '<div class="qh"><span>' + devName + ' · ' + (p.unit ? p.unit + '단원' : '종합') + '</span><button class="imgbtn" id="qX" title="닫기"><img src="img/g/m_clear.png" alt="닫기" style="height:40px"></button></div>';
    if (p.crown) h += '<div class="prompt">👑 왕관 문제 (여러 단원 종합)</div>';
    if (p.type === 'code') {
      h += '<div class="prompt">' + esc(p.prompt) + '</div>';
      const my = (GAME.clues || {})[Q.srcInfo.id] || [];
      h += '<div class="muted" style="color:#7a5a30;text-align:center;font-size:14px">내 단서 (친구들은 다른 단서를 가지고 있어요. 신호로 모여서 함께 보세요!)</div>';
      my.forEach(c => { h += '<div class="clue">🔎 ' + esc(c) + '</div>'; });
    } else {
      h += '<div class="prompt">' + esc(p.prompt) + '</div>';
      if (p.passage) h += '<div class="passage">' + esc(p.passage) + '</div>';
      if (p.big) h += '<div class="big">' + esc(p.big) + '</div>';
      if (p.ko && (p.type === 'blank' || p.type === 'order')) h += '<div class="ko">' + esc(p.ko) + '</div>';
    }
    if (p.type === 'order') {
      h += '<div class="ans" id="qAns">' + (Q.picked.length ? Q.picked.map(i => '<button class="tile" data-un="' + i + '">' + esc(p.tiles.find(t => t.i === i).w) + '</button>').join('') : '<span style="color:#b08a5a">낱말을 순서대로 눌러요</span>') + '</div>';
      h += '<div class="tiles">' + p.tiles.map(t => '<button class="tile' + (Q.picked.includes(t.i) ? ' used' : '') + '" data-t="' + t.i + '">' + esc(t.w) + '</button>').join('') + '</div>';
    } else {
      h += '<div class="opts">' + p.opts.map((o, i) => '<button class="opt" data-o="' + i + '">' + esc(o) + '</button>').join('') + '</div>';
    }
    h += '<div class="fb" id="qFb"></div>';
    h += '<div class="qfoot"><button class="btn sm gold" id="qHint"><img class="qicon" src="img/g/m_hint.png" alt="">힌트 (' + (Q.hints ?? 0) + ')</button>' + (p.type === 'order' ? '<span><button class="btn sm" id="qReset">↺ 다시</button> <button class="btn green" id="qGo"><img class="qicon" src="img/g/m_submit.png" alt="">확인</button></span>' : '') + '</div>';
    box.innerHTML = h;
    $('#qX').onclick = () => closeQ();
    if (p.type === 'code') $('#qHint').style.visibility = 'hidden';
    $('#qHint').onclick = () => {
      socket.emit('q:hint', { qid: Q.qid }, r => {
        if (!r || r.err) return feedback(r && r.err ? r.err : '힌트를 쓸 수 없어요.', 'no');
        Q.hints = r.left; $('#qHint').innerHTML = '<img class="qicon" src="img/g/m_hint.png" alt="">힌트 (' + r.left + ')';
        if (r.kind === 'remove' && r.remove) { $$('#qbox .opt').forEach(b => { if (b.textContent === r.remove) b.classList.add('gone'); }); }
        if (r.text) feedback('💡 ' + r.text, '');
      });
    };
    if (p.type === 'order') {
      $$('#qbox [data-t]').forEach(b => b.onclick = () => { if (Q.done) return; const i = +b.dataset.t; if (!Q.picked.includes(i)) { Q.picked.push(i); G.sfx('tick'); renderQ(); } });
      $$('#qbox [data-un]').forEach(b => b.onclick = () => { if (Q.done) return; const i = +b.dataset.un; Q.picked = Q.picked.filter(x => x !== i); renderQ(); });
      $('#qReset').onclick = () => { Q.picked = []; renderQ(); };
      $('#qGo').onclick = () => { if (Q.picked.length !== p.tiles.length) return feedback('낱말을 모두 골라 주세요.', 'no'); answer(Q.picked.slice()); };
    } else {
      $$('#qbox .opt').forEach(b => b.onclick = () => { if (Q.done) return; answer(p.opts[+b.dataset.o], b); });
    }
    if (fb) feedback(fb[0], fb[1]);
  }
  function feedback(t, k) { const f = $('#qFb'); if (f) { f.textContent = t; f.className = 'fb ' + (k || ''); } }
  function answer(a, btn) {
    const q = Q; if (!q || q.busy) return; q.busy = true;
    socket.emit('q:ans', { qid: q.qid, answer: a }, r => {
      q.busy = false;
      if (!r || r.err) { closeQ(true); return; }
      if (r.ok) {
        q.done = true; G.sfx('good');
        if (btn) btn.classList.add('ok');
        feedback('✨ 정답! +' + r.pts + '점', 'ok');
        setTimeout(() => { if (Q === q) closeQ(true); }, 1000);
      } else {
        G.sfx('buzz');
        if (btn) btn.classList.add('no');
        if (r.reveal) {
          q.done = true;
          feedback('정답은 "' + r.answer + '" 이었어요. 다시 도전하면 새 문제가 나와요!', 'no');
          $$('#qbox .opt').forEach(b => { if (b.textContent === r.answer) b.classList.add('ok'); });
          setTimeout(() => { if (Q === q) closeQ(true); }, 2600);
        } else {
          feedback('아쉬워요! 한 번 더 생각해 봐요.', 'no');
          if (q.pub.type === 'order') { q.picked = []; setTimeout(() => { if (Q === q) renderQ(['아쉬워요! 한 번 더 생각해 봐요.', 'no']); }, 600); }
        }
      }
    });
  }

  // 단서 수첩
  $('#hClue').onclick = () => {
    const cl = GAME.clues || {};
    const box = $('#qbox'); $('#qwrap').classList.remove('hide');
    let h = '<div class="qh"><span>📜 단서 수첩</span><button class="btn sm red" id="qX">닫기</button></div><div class="prompt">내가 받은 단서예요. 친구들의 단서와 합치면 정답을 알 수 있어요!</div>';
    Object.values(cl).forEach(list => list.forEach(c => { h += '<div class="clue">🔎 ' + esc(c) + '</div>'; }));
    box.innerHTML = h.replace('<button class="btn sm red" id="qX">닫기</button>', '<button class="imgbtn" id="qX" title="닫기"><img src="img/g/m_clear.png" alt="닫기" style="height:40px"></button>'); $('#qX').onclick = () => { $('#qwrap').classList.add('hide'); };
  };

  // ---------------- 신호·토스트 ----------------
  function buildSignals(on) {
    const box = $('#sigs'); box.innerHTML = '';
    if (on === false) return;
    const small = innerHeight < 560 || innerWidth < 700;
    const tg = document.createElement('button'); tg.textContent = '📣 신호'; tg.className = 'sigtg';
    tg.onclick = () => box.classList.toggle('open');
    box.appendChild(tg); tg.hidden = !small;
    box.classList.toggle('fold', small); box.classList.remove('open');
    SIGNALS.forEach((s, i) => {
      const b = document.createElement('button'); b.className = 'sig';
      b.innerHTML = '<img src="img/g/sig_' + ({ here: 'go_right', wait: 'wait', plate: 'pressure', help: 'help' }[s.id]) + '.png" alt="">' + esc(s.ko);
      b.onclick = () => { G.unlockAudio(); socket.emit('signal', s.id); box.classList.remove('open'); };
      box.appendChild(b);
    });
  }
  function toast(text, kind) {
    const box = $('#toasts');
    const d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.textContent = text;
    box.appendChild(d);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => d.remove(), kind === 'teacher' ? 7000 : 3800);
  }
  window.CQtoast = toast;

  // ---------------- 결과 ----------------
  let resTimer = null;
  function showResult(d) {
    closeQ(true);
    const box = $('#resBox');
    const st = STAGES.find(s => s.id === (d.res && d.res.stage)) || GAME.st || {};
    const nx = d.next ? STAGES.find(s => s.id === d.next) : null;
    const r = d.res || {};
    const mm = Math.floor((r.time || 0) / 60) + '분 ' + ((r.time || 0) % 60) + '초';
    box.innerHTML = '<img class="banner" src="img/g/' + (d.success ? 'stage_clear' : 'times_up') + '.png" alt="' + (d.success ? '스테이지 성공' : '시간 종료') + '">' +
      '<div class="stars">' + (d.success ? (r.escaped >= r.members ? '⭐⭐⭐' : '⭐⭐') : '⭐') + '</div>' +
      '<div style="font-family:var(--pix);font-size:18px">' + esc(st.name || '') + '</div>' +
      '<div class="rgrid"><div><b>걸린 시간</b>' + mm + '</div><div><b>팀 점수</b>+' + (r.teamPts || 0) + ' (합계 ' + d.teamScore + ')</div><div><b>협동 장치</b>' + (r.coop || 0) + '개 작동</div><div><b>내 개인 점수</b>' + d.myScore + '점</div></div>' +
      (d.last ? '<div class="ttl" style="font-size:18px">👑 모든 스테이지 완료! 선생님의 안내를 기다려요.</div>' : '<div>다음: <b class="ttl">' + esc(nx ? (nx.world === 13 ? '종합 · ' : 'UNIT ' + nx.world + ' · ') + nx.name : '') + '</b> <span id="resCd"></span></div>');
    $('#result').classList.remove('hide');
    G.sfx(d.success ? (d.last ? 'kingdom' : 'clear') : 'timeup');
    clearInterval(resTimer);
    if (!d.last) { let n = 8; const tick = () => { const e = $('#resCd'); if (e) e.textContent = '(' + n + '초 뒤 출발)'; n--; }; tick(); resTimer = setInterval(tick, 1000); }
  }
  function showFinal(d) {
    const box = $('#resBox');
    box.innerHTML = '<img class="banner" src="img/g/quest_complete.png" alt="원정대 완주"><div class="ttl" style="font-size:20px">' + esc(d.team) + ' · ' + d.score + '점</div>' +
      '<table class="rank">' + d.ranking.map((t, i) => '<tr><td>' + (i < 3 ? '<img class="medal" src="img/g/medal_' + ['gold', 'silver', 'bronze'][i] + '.png" alt=""> ' : '') + (i + 1) + '위</td><td>' + esc(t.name) + '</td><td>' + t.score + '점</td><td>성공 ' + t.clears + '</td></tr>').join('') + '</table>' +
      '<div class="muted">수고했어요! 오늘 배운 영어 표현을 친구와 한 번 더 말해 봐요.</div>';
    $('#result').classList.remove('hide');
    G.sfx('complete'); G.music('results');
  }

  // ---------------- 조작 ----------------
  function bindPad(id, on, off) {
    const el = $(id);
    const down = e => { e.preventDefault(); el.classList.add('on'); G.unlockAudio(); try { el.setPointerCapture(e.pointerId); } catch (x) { } on(); };
    const up = e => { el.classList.remove('on'); off && off(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  }
  bindPad('#bL', () => { input.left = true; }, () => { input.left = false; });
  bindPad('#bR', () => { input.right = true; }, () => { input.right = false; });
  bindPad('#bJ', () => { input.jump = true; input.jumpPressed = true; }, () => { input.jump = false; });
  bindPad('#bA', () => doAction());
  addEventListener('keydown', e => {
    if (!GAME.active || $('#game').classList.contains('hide')) return;
    if (e.target && e.target.tagName === 'INPUT' && e.target.offsetParent !== null) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') input.left = true;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') input.right = true;
    else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') { if (!input.jump) input.jumpPressed = true; input.jump = true; e.preventDefault(); }
    else if (k === 'e' || k === 'E' || k === 'Enter') { if ($('#qwrap').classList.contains('hide')) doAction(); }
    else if (k === 'Escape') closeQ();
    else if (k >= '1' && k <= '4' && $('#qwrap').classList.contains('hide')) socket.emit('signal', SIGNALS[+k - 1].id);
  });
  addEventListener('keyup', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') input.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') input.right = false;
    else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') input.jump = false;
  });
  addEventListener('blur', () => { input.left = input.right = input.jump = false; });
  const SND_ICON = ['🔊', '🎵✕', '🔇'];
  $('#hSnd').textContent = SND_ICON[G.soundLevel()];
  $('#hSnd').onclick = () => { G.unlockAudio(); const lv = G.cycleSound(); $('#hSnd').textContent = SND_ICON[lv]; CQtoast(['소리를 모두 켰어요.', '배경 음악을 껐어요. (효과음은 켜짐)', '소리를 모두 껐어요.'][lv]); };
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
  }
  function updateMobileLayout() {
    const hud = $('#hud'), mission = $('#mission'), game = $('#game');
    game.style.setProperty('--cq-hud-height', hud.getBoundingClientRect().bottom + 'px');
    game.style.setProperty('--cq-mission-height', mission.offsetHeight + 'px');
    game.style.setProperty('--cq-pad-height', $('#bJ').offsetHeight + 'px');
    const box = $('#sigs'), small = innerHeight < 560 || innerWidth < 700;
    box.classList.toggle('fold', small);
    const toggle = box.querySelector('.sigtg'); if (toggle) toggle.hidden = !small;
  }
  $('#hTeam').onclick = () => { const b = $('#hTeamBox'), o = b.classList.toggle('open'); $('#hTeam').setAttribute('aria-expanded', o); setTimeout(updateMobileLayout, 0); };
  // 가로 전용: 세로가 되면 조작을 멈추고, 터치 기기는 전체 화면 + 가로 고정을 시도한다.
  const portraitMQ = matchMedia('(orientation: portrait)');
  const onOrient = () => { if (portraitMQ.matches) clearControls(); };
  portraitMQ.addEventListener ? portraitMQ.addEventListener('change', onOrient) : portraitMQ.addListener(onOrient);
  let landscapeTried = false;
  function tryLandscape() {
    if (landscapeTried || !matchMedia('(pointer: coarse)').matches) return;
    landscapeTried = true;
    const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) {} };
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(lock).catch(lock); else lock();
  }
  document.addEventListener('pointerdown', e => { if (GAME.active && e.target.closest('#game')) tryLandscape(); }, { once: false, passive: true });
  if (window.ResizeObserver) { const ro = new ResizeObserver(updateMobileLayout); ['#hud','#mission','#bJ'].forEach(id => ro.observe($(id))); }
  addEventListener('resize', () => { if (GAME.active) resize(); updateMobileLayout(); });
  function clearControls() { input.left = input.right = input.jump = input.jumpPressed = false; document.querySelectorAll('#ctl .pad.on').forEach(el => el.classList.remove('on')); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearControls(); });
  addEventListener('blur', clearControls);
  const modalObserver = new MutationObserver(() => { if (['#qwrap','#result','#paused'].some(id => !$(id).classList.contains('hide'))) clearControls(); });
  ['#qwrap','#result','#paused'].forEach(id => modalObserver.observe($(id), {attributes:true,attributeFilter:['class']}));
  document.addEventListener('gesturestart', e => e.preventDefault());
  addEventListener('pointerdown', () => G.unlockAudio(), { passive: true });
  document.addEventListener('contextmenu', e => { if (e.target.closest('#game')) e.preventDefault(); });

  // ---------------- 시작 ----------------
  G.load().then(() => {
    if (IS_TEACHER || IS_TV) return; // teacher.js가 처리
    const tc = $('#titleChars');
    for (let i = 0; i < 8; i++) { const c = document.createElement('canvas'); c.width = 48; c.height = 52; G.drawCharIcon(c, i, i % 3 === 0 ? 'win' : 'idle'); tc.appendChild(c); }
    bgOn = false;
    requestAnimationFrame(loop);
    show('title');
    if (ST.token) { ST.joinedOnce = true; joinGame(); }
  });
})();
