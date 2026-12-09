/* 꼬마 왕관 원정대 — 교사 관리 화면 · TV 관전 화면
   © 2026 seoyuha · 무단 복제·재가공·재배포 금지 */
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search);
  if (!qs.has('teacher') && !qs.has('tv')) return;
  const socket = window.CQS, G = window.CQG, esc = window.esc;
  const { STAGES, WORLDS, TS, PHYS } = CQ;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const css = document.createElement('style');
  css.textContent = `
  #teacher{font-size:15px}
  #teacher .box{box-shadow:inset 0 0 0 1px #30383b,0 3px 9px #0005}
  #teacher .th,#tv .tvh,#tv .tvr{border-color:#96703b}
  .th{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;background:#1c2328;border-bottom:3px solid #655137;position:sticky;top:0;z-index:5}
  .th .lg{font-family:var(--pix);color:var(--gold);font-size:20px;margin-right:6px}
  .tabs{display:flex;gap:6px;flex-wrap:wrap}
  .tab{font-family:var(--pix);padding:8px 14px;border:2px solid #96703b;border-radius:6px;background:#12191d}
  .tab.on{background:var(--gold);color:#3a2416;border-color:#fff3b0}
  .pill{font-family:var(--pix);font-size:13px;padding:3px 10px;border-radius:12px;background:#655137}
  .pill.play{background:#1d8a44}.pill.pause{background:#b8891c}.pill.end{background:#7a2a3a}
  .tbody{padding:12px 14px;display:grid;grid-template-columns:330px 1fr;gap:12px;align-items:start}
  @media (max-width:900px){.tbody{grid-template-columns:1fr}}
  .box{background:#1c2328;border:2px solid #655137;border-radius:8px;padding:10px 12px}
  .box h3{font-family:var(--pix);font-weight:400;color:var(--gold);margin:0 0 8px;font-size:17px}
  .set{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:7px 0;font-size:14px}
  .set > span:first-child{white-space:nowrap}
  .set select,.set input[type=number]{background:#12191d;color:#fff;border:2px solid #96703b;border-radius:5px;height:34px;padding:0 6px}
  .seg{display:flex;gap:4px}.seg button{padding:6px 10px;border:2px solid #96703b;border-radius:6px;background:#12191d;font-size:14px}
  .seg button.on{background:var(--gold);color:#3a2416;border-color:#fff3b0}
  .units{display:flex;gap:4px;flex-wrap:wrap}.units label{background:#12191d;border:2px solid #96703b;border-radius:5px;padding:4px 8px;font-size:13px;cursor:pointer}
  .units label.on{border-color:var(--gold);color:var(--gold)}
  .ctl{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}
  .ctl .btn{font-size:14px;min-height:42px;padding:2px 6px}
  .ctl .imgbtn img{width:100%;height:auto;max-height:64px;object-fit:contain}
  .ctl .imgbtn.tall img{max-height:96px}
  .modes{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}
  .modes .imgbtn img{width:100%;height:auto}
  .modes .imgbtn{opacity:.45;border-radius:8px}
  .modes .imgbtn.on{opacity:1;outline:3px solid var(--gold);outline-offset:2px}
  #tv .tvc .cap img{height:18px;vertical-align:middle}
  .studs{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:6px}
  .stu{background:#12191d;border:2px solid #655137;border-radius:6px;padding:4px 6px;font-size:13px;display:flex;flex-direction:column;gap:3px}
  .stu .nm{display:flex;align-items:center;gap:5px}
  .dot{width:9px;height:9px;border-radius:50%;background:#555;display:inline-block}.dot.on{background:#58f08a}
  .stu .kick{margin-left:auto;background:#5a2020;color:#ffd7d7;border:1px solid #a04444;border-radius:4px;width:24px;height:22px;line-height:18px;font-size:12px;cursor:pointer;padding:0}
  .stu .kick:hover{background:#8a2a2a}
  .stu.wait{border-color:#3cc4b0}
  .stu .wtag{font-size:11px;color:#3cc4b0}
  .kk{display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0}
  .stu select{background:#1c2328;color:#fff;border:1px solid #96703b;border-radius:4px;height:26px;font-size:12px}
  .teams{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;margin-top:10px}
  .tcard{background:#12191d;border:2px solid #96703b;border-radius:8px;padding:8px 10px}
  .tcard h4{margin:0;font-family:var(--pix);font-weight:400;font-size:16px;display:flex;justify-content:space-between;color:#fff}
  .tcard .meta{font-size:13px;color:var(--ink2);margin:4px 0;line-height:1.5}
  .tcard .mem{display:flex;flex-wrap:wrap;gap:3px;margin:4px 0}
  .tcard .mem span{font-size:12px;background:#30383b;border-radius:4px;padding:1px 6px}
  .tcard .mem span.off{opacity:.45;text-decoration:line-through}
  .tcard .bar{height:8px;background:#30383b;border-radius:4px;overflow:hidden}.tcard .bar i{display:block;height:100%;background:linear-gradient(90deg,#ffd23e,#58f08a)}
  .tcard .acts{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}
  .tcard .acts .btn{font-size:12px;min-height:32px;padding:0 6px;border-width:7px}
  .tcard select{background:#1c2328;color:#fff;border:1px solid #96703b;border-radius:4px;height:32px;font-size:12px;max-width:150px}
  table.tt{border-collapse:collapse;width:100%;font-size:13px}
  table.tt th,table.tt td{border-bottom:1px solid #655137;padding:5px 6px;text-align:center;white-space:nowrap}
  table.tt th{color:var(--gold);font-weight:600;position:sticky;top:0;background:#1c2328}
  table.tt td.l{text-align:left}
  .codegrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
  .code{background:#12191d;border:2px solid #96703b;border-radius:6px;padding:6px 8px;font-size:13px}
  .code b{font-family:var(--pix);font-size:20px;color:var(--gold);letter-spacing:.1em;display:block}
  #watch{position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.8);display:flex;flex-direction:column;padding:12px}
  #watch canvas{flex:1;width:100%;min-height:0;border:2px solid #96703b;border-radius:8px;background:#000}
  .wh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-family:var(--pix);color:var(--gold);font-size:18px}
  /* TV */
  #tv .tvh{display:flex;justify-content:space-between;align-items:center;padding:8px 16px;font-family:var(--pix);color:var(--gold);font-size:22px;background:#090d12;border-bottom:3px solid #655137}
  #tv .tvg{position:absolute;top:52px;left:0;right:0;bottom:56px;display:grid;gap:8px;padding:8px}
  #tv .tvc{position:relative;border:3px solid #96703b;border-radius:8px;overflow:hidden;background:#000}
  #tv .tvc canvas{position:absolute;inset:0;width:100%;height:100%}
  #tv .tvc .cap{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;padding:4px 10px;background:rgba(9,13,18,.8);font-family:var(--pix);font-size:15px}
  #tv .tvr{position:absolute;left:0;right:0;bottom:0;height:56px;display:flex;gap:10px;align-items:center;justify-content:center;background:#090d12;border-top:3px solid #655137;font-family:var(--pix);font-size:18px}
  #tv .tvr span{background:#1c2328;border:2px solid #96703b;border-radius:6px;padding:4px 10px}
  @media print{ body *{visibility:hidden} #printArea,#printArea *{visibility:visible} #printArea{position:absolute;left:0;top:0;width:100%;color:#000} }
  #printArea{display:none}
  @media print{#printArea{display:block}}
  .slip{display:inline-block;width:31%;margin:1%;border:1px dashed #555;padding:8px;font-size:13px;color:#000;break-inside:avoid}
  .slip b{font-size:22px;letter-spacing:.15em}
  `;
  document.head.appendChild(css);

  let TOK = localStorage.getItem('cq_ttok');
  let CLS = localStorage.getItem('cq_tcls');
  let OV = null, TAB = 'play', CLASSES = [];

  G.load().then(() => { if (qs.has('tv')) tvStart(); else teacherStart(); });

  // ================= 교사 =================
  function teacherStart() {
    window.CQshow('teacher');
    $('#bg').classList.add('hide'); $('#foot').classList.add('hide');
    if (TOK) socket.emit('tc:login', { token: TOK }, r => { if (r.ok) afterLogin(r); else loginView(); });
    else loginView();
    socket.on('connect', () => { if (TOK && CLASSES.length) socket.emit('tc:login', { token: TOK }, r => { if (r.ok) joinCls(CLS); }); });
    socket.on('tc:overview', o => { if (o.cls === CLS) { OV = o; if (TAB === 'play') renderPlay(); } });
  }
  function loginView() {
    $('#teacher').innerHTML = `<div class="scr" style="position:fixed"><div class="card pn" style="width:min(420px,92vw)">
      <h2>🧑‍🏫 교사 관리</h2>
      <div class="field"><label>선생님 비밀번호</label><input id="tpw" type="password" autocomplete="current-password"></div>
      <div class="row"><button class="btn gold" id="tgo" style="min-width:180px">들어가기</button> <a class="btn sm" href="./">처음으로</a></div>
      <div class="err" id="terr"></div></div></div>`;
    const go = () => socket.emit('tc:login', { pw: $('#tpw').value }, r => {
      if (!r.ok) return $('#terr').textContent = r.err || '오류';
      TOK = r.token; localStorage.setItem('cq_ttok', TOK); afterLogin(r);
    });
    $('#tgo').onclick = go; $('#tpw').addEventListener('keydown', e => e.key === 'Enter' && go()); setTimeout(() => $('#tpw').focus(), 50);
  }
  function afterLogin(r) {
    CLASSES = r.classes;
    if (!CLASSES.some(c => c.id === CLS)) CLS = CLASSES[0].id;
    joinCls(CLS);
  }
  function joinCls(cls) {
    CLS = cls; localStorage.setItem('cq_tcls', cls);
    socket.emit('tc:join', { cls }, o => { OV = o; render(); });
  }
  function cmd(c, extra, cb) {
    socket.emit('tc:cmd', Object.assign({ cls: CLS, cmd: c }, extra || {}), r => { if (r && r.err) alert(r.err); cb && cb(r); });
  }
  function render() {
    const statusTxt = { lobby: '대기 중', playing: '진행 중', paused: '일시정지', ended: '종료' }[OV.status] || OV.status;
    const pcls = { playing: 'play', paused: 'pause', ended: 'end' }[OV.status] || '';
    $('#teacher').innerHTML = `
      <div class="th">
        <img src="img/g/logo.png" alt="꼬마 왕관 원정대" style="height:46px"><span class="lg">교사</span>
        <div class="tabs">${CLASSES.map(c => `<button class="tab ${c.id === CLS ? 'on' : ''}" data-cls="${c.id}">${esc(c.label)}</button>`).join('')}</div>
        <span class="pill ${pcls}" id="stPill">${statusTxt}</span>
        <span style="flex:1"></span>
        <div class="tabs">
          <button class="tab ${TAB === 'play' ? 'on' : ''}" data-tab="play">🎮 수업 진행</button>
          <button class="tab ${TAB === 'rec' ? 'on' : ''}" data-tab="rec">📊 학습 기록</button>
        </div>
        <button class="imgbtn" id="tvOpen" title="교실 TV 보기"><img src="img/g/ui_tv_view.png" alt="교실 TV 보기" style="height:44px"></button>
        <button class="btn sm" id="tOut">로그아웃</button>
      </div>
      <div id="tmain"></div>`;
    $$('[data-cls]').forEach(b => b.onclick = () => joinCls(b.dataset.cls));
    $$('[data-tab]').forEach(b => b.onclick = () => { TAB = b.dataset.tab; render(); });
    $('#tvOpen').onclick = () => window.open('./?tv=' + encodeURIComponent(CLS), 'cqtv');
    $('#tOut').onclick = () => { localStorage.removeItem('cq_ttok'); location.href = './'; };
    if (TAB === 'play') renderPlay(true); else renderRec();
  }

  // ----- 수업 진행 -----
  function stageName(id) { const s = STAGES.find(x => x.id === id); if (!s) return '-'; return (s.world === 13 ? '종합' : s.world + '단원') + ' ' + s.name; }
  function renderPlay(full) {
    if (!OV) return;
    const m = $('#tmain'); if (!m) return;
    const pill = $('#stPill'); if (pill) { pill.textContent = { lobby: '대기 중', playing: '진행 중', paused: '일시정지', ended: '종료' }[OV.status]; pill.className = 'pill ' + ({ playing: 'play', paused: 'pause', ended: 'end' }[OV.status] || ''); }
    const S = OV.settings;
    if (full || !$('#setBox')) {
      m.innerHTML = `<div class="tbody">
        <div>
          <div class="box" id="setBox">
            <h3>⚙️ 수업 설정</h3>
            <div class="modes"><button class="imgbtn" data-mode="regular" title="정규 협동 탐험"><img src="img/g/ui_regular_mode.png" alt="정규 협동 탐험"></button><button class="imgbtn" data-mode="quick" title="빠른 총복습"><img src="img/g/ui_quick_mode.png" alt="빠른 총복습"></button></div>
            <div class="muted" style="font-size:12px;margin:-2px 0 6px" id="modeHelp"></div>
            <div class="set" id="unitRow"><span>단원</span><div class="units" id="unitBox"></div></div>
            <div class="set"><span>들어오면 자동으로 팀 배정</span><input type="checkbox" id="sJoin"></div>
            <div class="set"><span>게임 중 늦게 온 친구: 몇 명 모이면 새 팀</span><select id="sLate">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}">${n}명</option>`).join('')}</select></div>
            <div class="set"><span>인원이 안 모이면 강제 배정</span><select id="sWait">${[[0, '안 함'], [10, '10초 뒤'], [30, '30초 뒤'], [60, '1분 뒤']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
            <div class="set"><span>자동 팀: 5~6명, 모자라면 🤖 AI 친구</span><input type="checkbox" id="sAI"></div>
            <div class="set"><span>스테이지마다 힌트</span><select id="sHint">${[0, 1, 2, 3, 4, 5].map(n => `<option>${n}</option>`).join('')}</select></div>
            <div class="set"><span>열쇠 조건(1인 정답 수)</span><select id="sKey">${[1, 2, 3].map(n => `<option>${n}</option>`).join('')}</select></div>
            <div class="set"><span>제한 시간 배율</span><select id="sTime">${[[0.75, '짧게 ×0.75'], [1, '기본'], [1.25, '넉넉 ×1.25'], [1.5, '여유 ×1.5']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
            <div class="set"><span>빠른 모드: 시간 끝나면 다음 미션</span><input type="checkbox" id="sAdv"></div>
            <div class="set"><span>정규 모드에도 제한 시간</span><input type="checkbox" id="sLim"></div>
            <div class="set"><span>협동 신호 버튼</span><input type="checkbox" id="sSig"></div>
            <div class="set"><span>어두운 시야(내 캐릭터 전방 중심)</span><input type="checkbox" id="sDark"></div>
          </div>
          <div class="box" style="margin-top:10px">
            <h3>🎮 진행</h3>
            <div class="ctl">
              <button class="imgbtn tall" id="cAuto" title="자동 팀 편성"><img src="img/g/ui_team_setup.png" alt="팀 편성"></button>
              <button class="imgbtn tall" id="tvOpen2" title="교실 TV 보기"><img src="img/g/ui_tv_view.png" alt="교실 TV 보기"></button>
              <button class="imgbtn" id="cStart" title="게임 시작"><img src="img/g/ui_game_start.png" alt="게임 시작"></button>
              <button class="imgbtn" id="cPause" title="일시정지"><img src="img/g/ui_pause.png" alt="일시정지"></button>
              <button class="imgbtn" id="cRestart" title="모두 다시 시작"><img src="img/g/ui_restart.png" alt="다시 시작"></button>
              <button class="btn" id="cNext">⏭ 모두 다음</button>
              <button class="btn" id="cHint">💡 힌트 +1</button>
              <button class="btn" id="cTime">⏰ 시간 +1분</button>
              <button class="btn" id="cSay">📢 공지</button>
              <button class="imgbtn" id="cEnd" title="게임 종료"><img src="img/g/ui_game_end.png" alt="게임 종료"></button>
              <button class="btn steel" id="cLobby">대기실로</button>
            </div>
            <div class="muted" style="font-size:12px;margin-top:8px;line-height:1.5">학생은 첫 화면 → 학생 입장 → 반 → 별명으로 들어와요. 같은 별명을 쓰면 기록이 이어져요.<br>학생이 들어오면 자동으로 5~6명 팀에 들어가요. [팀 편성]을 누르면 처음부터 새로 섞어요. 학생 칸의 팀 선택으로 직접 옮기고, ✕로 내보낼 수 있어요.<br>게임 중에 늦게 온 학생은 정해 둔 수만큼 모이면 새 팀으로 출발하고, 정한 시간 안에 안 모이면 AI 자리(없으면 사람이 가장 적은 팀)에 강제 배정돼요. [⚡ 자동 배정]은 팀이 없는 학생을 지금 바로 넣어요.<br>자동 팀 편성은 5~6명씩 나누고, 5명이 안 되는 팀은 AI 친구가 채워요(AI는 발판·무거운 상자·색깔 문을 도와주고 자기 몫 문제를 풀어요).<br>문제: <b id="qbSt"></b> <button class="btn sm" id="qbRe" style="min-height:30px">문제 은행 다시 불러오기</button><br>저장: ${OV.firebase ? 'Firebase(서버를 다시 켜도 남아요)' : '서버 파일 — 무료 서버가 다시 시작되면 지워질 수 있으니 [학습 기록]에서 가끔 백업을 내려받아 주세요.'}</div>
          </div>
        </div>
        <div>
          <div class="box"><h3 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">🧒 접속한 학생 <span id="onCnt" class="muted" style="font-size:13px"></span><button class="btn green sm" id="cAssign" style="margin-left:auto">⚡ 자동 배정</button></h3><div class="studs" id="studs"></div><div id="kickedBox" class="muted" style="font-size:12px;margin-top:6px"></div></div>
          <div class="teams" id="teams"></div>
        </div></div>`;
      bindSettings();
    }
    // 설정 값 반영
    $$('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === OV.mode));
    const t2 = $('#tvOpen2'); if (t2) t2.onclick = () => window.open('./?tv=' + encodeURIComponent(CLS), 'cqtv');
    $('#modeHelp').textContent = OV.mode === 'quick' ? '40분 한 차시: 6개 왕국의 열쇠의 방 + 최종 도전 (미션마다 제한 시간)' : '여러 차시: 고른 단원마다 탐험 → 협동 퍼즐 → 열쇠의 방 (+ 2단원 이상이면 최종 도전)';
    $('#unitRow').style.display = OV.mode === 'quick' ? 'none' : '';
    const ub = $('#unitBox');
    if (ub && !ub.dataset.k || ub.dataset.k !== S.units.join()) {
      ub.dataset.k = S.units.join();
      ub.innerHTML = [7, 8, 9, 10, 11, 12].map(u => `<label class="${S.units.includes(u) ? 'on' : ''}"><input type="checkbox" value="${u}" ${S.units.includes(u) ? 'checked' : ''} style="display:none">${u}단원</label>`).join('');
      $$('#unitBox input').forEach(i => i.onchange = () => { const u = $$('#unitBox input').filter(x => x.checked).map(x => +x.value); if (!u.length) { i.checked = true; return; } cmd('settings', { settings: { units: u } }); });
    }
    if (document.activeElement && document.activeElement.tagName !== 'SELECT') {
      $('#sHint').value = S.hints; $('#sKey').value = S.keyPer; $('#sTime').value = S.timeScale; $('#sLate').value = S.lateMin || 3; $('#sWait').value = S.lateWait != null ? S.lateWait : 30;
    }
    $('#sJoin').checked = S.autoJoin !== false; $('#sAI').checked = S.aiFill !== false; $('#sAdv').checked = !!S.quickAdvance; $('#sLim').checked = !!S.regularLimit; $('#sSig').checked = S.signals !== false; $('#sDark').checked = S.dark !== false;
    $('#cPause').innerHTML = OV.status === 'paused' ? '<span class="btn green" style="width:100%">▶ 계속</span>' : '<img src="img/g/ui_pause.png" alt="일시정지">';
    const qb = OV.qbank || {}; const qe = $('#qbSt');
    if (qe) qe.textContent = ({ online: '✅ 공통 문제 은행', cache: '⚠️ 문제 은행 저장본', seed: '⚠️ 문제 은행 기본본(연결 안 됨)', builtin: '⚠️ 게임 내장 문제' }[qb.source] || '-') + (qb.at ? ' · ' + new Date(qb.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '');
    // 학생
    const teamIds = OV.teams.map(t => t.id);
    const maxT = Math.max(8, ...teamIds);
    const wt = OV.waiting || { count: 0, need: 3 };
    $('#onCnt').textContent = '(' + OV.online.filter(s => s.conn).length + '명 접속' + (OV.ai ? ' · AI 친구 ' + OV.ai + '명' : '') + (wt.count ? ' · ⏳ 새 팀 대기 ' + wt.count + '/' + wt.need : '') + ')';
    $('#studs').innerHTML = OV.online.map(s => `<div class="stu${s.wait ? ' wait' : ''}"><div class="nm"><span class="dot ${s.conn ? 'on' : ''}"></span><b>${esc(s.name)}</b>${s.wait ? '<span class="wtag">⏳대기</span>' : ''}<button class="kick" data-kick="${s.num}" data-nm="${esc(s.name)}" title="내보내기">✕</button></div>
      <select data-move="${s.num}"><option value="0">팀 없음</option>${Array.from({ length: maxT }, (_, i) => i + 1).map(i => `<option value="${i}" ${s.team === i ? 'selected' : ''}>${i}팀${OV.teams.some(t => t.id === i) ? '' : ' (새 팀)'}</option>`).join('')}</select></div>`).join('') || '<div class="muted">아직 들어온 학생이 없어요.</div>';
    $$('[data-move]').forEach(sel => sel.onchange = () => cmd('move', { num: +sel.dataset.move, team: +sel.value }, r => { if (r && r.err) alert(r.err); }));
    $$('[data-kick]').forEach(b => b.onclick = () => { if (confirm('"' + b.dataset.nm + '" 학생을 내보낼까요?\n같은 별명으로는 다시 들어올 수 없어요(아래 [다시 허용]으로 풀 수 있어요).')) cmd('kick', { num: +b.dataset.kick }, r => { if (r && r.err) alert(r.err); }); });
    const kb = $('#kickedBox');
    if (kb) { kb.innerHTML = (OV.kicked || []).length ? '🚫 내보낸 별명: ' + OV.kicked.map(k => `<span class="kk">${esc(k.name)} <button class="btn sm" data-unkick="${k.num}">다시 허용</button></span>`).join(' ') : ''; $$('[data-unkick]').forEach(b => b.onclick = () => cmd('unkick', { num: +b.dataset.unkick })); }
    // 팀 카드
    $('#teams').innerHTML = OV.teams.map(T => {
      const mem = T.members.map(n => { const ai = n >= 9000; const s = OV.online.find(x => x.num === n); return `<span class="${ai || (s && s.conn) ? '' : 'off'}">${esc((T.names || {})[n] || '')} (${(T.q || {})[n] || 0})</span>`; }).join('');
      const keyTxt = { locked: '🔒 잠김', free: '🗝️ 열림', held: '🗝️ 보관 중', used: '🚪 문 열림' }[T.key] || '-';
      const tm = T.elapsed, tl = T.limit;
      const phase = { idle: '대기', play: '진행 중', result: '결과 보는 중', done: '모두 완료' }[T.phase] || T.phase;
      const pct = T.total ? Math.round(100 * (T.idx + (T.phase === 'done' ? 1 : 0)) / T.total) : 0;
      const opts = (T.total ? (OV.mode === 'quick' ? CQ.QUICK : null) : null);
      return `<div class="tcard"><h4><span>👑 ${T.id}팀 · ${esc(T.name)}</span><span>${T.score}점</span></h4>
        <div class="mem">${mem}</div>
        <div class="meta">${T.stage ? (T.idx + 1) + '/' + T.total + ' · ' + esc(stageName(T.stage)) : '시작 전'} · ${phase}<br>
        ⏱ ${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}${(OV.mode === 'quick' || OV.settings.regularLimit) && tl ? ' / ' + Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0') : ''} · ${keyTxt} · 탈출 ${T.esc}/${T.conn} · 협동 ${T.coop}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="meta">${(T.results || []).map(r => (r.success ? '✅' : '⏰')).join(' ')}</div>
        <div class="acts"><button class="btn sm blue" data-watch="${T.id}">👁 관전</button><button class="btn sm" data-tre="${T.id}">↺ 다시</button><button class="btn sm" data-tnx="${T.id}">⏭ 다음</button>
        <button class="btn sm red" data-tdel="${T.id}" data-tnm="${esc(T.name)}" title="팀 없애기">🗑 팀 없애기</button>
        <select data-goto="${T.id}"><option value="">스테이지 이동…</option>${(T.total ? listFor() : []).map(id => `<option value="${id}">${esc(stageName(id))}</option>`).join('')}</select></div></div>`;
    }).join('') || '<div class="box muted">[자동 팀 편성]을 누르면 접속한 학생을 팀으로 나눠요. 학생 칸의 팀 선택으로 직접 옮길 수도 있어요.</div>';
    $$('[data-watch]').forEach(b => b.onclick = () => openWatch(+b.dataset.watch));
    $$('[data-tre]').forEach(b => b.onclick = () => cmd('restart', { team: +b.dataset.tre }));
    $$('[data-tnx]').forEach(b => b.onclick = () => cmd('next', { team: +b.dataset.tnx }));
    $$('[data-tdel]').forEach(b => b.onclick = () => { if (confirm(b.dataset.tdel + '팀(' + b.dataset.tnm + ')을 없앨까요?\n이 팀 학생들은 다른 팀으로 옮겨요(게임 중이면 AI 자리부터, 없으면 사람이 적은 팀으로).')) cmd('delTeam', { team: +b.dataset.tdel }, r => { if (r && r.err) alert(r.err); }); });
    $$('[data-goto]').forEach(s => s.onchange = () => { if (s.value) cmd('goto', { team: +s.dataset.goto, stage: s.value }); });
  }
  function listFor() {
    if (OV.mode === 'quick') return CQ.QUICK;
    const u = OV.settings.units; const l = STAGES.filter(s => u.includes(s.world)).map(s => s.id); if (u.length >= 2) l.push('final'); return l;
  }
  function bindSettings() {
    $$('[data-mode]').forEach(b => b.onclick = () => cmd('mode', { mode: b.dataset.mode }));
    $('#sAI').onchange = e => cmd('settings', { settings: { aiFill: e.target.checked } });
    $('#cAssign').onclick = () => cmd('assignNow', {}, r => { if (r && r.err) alert(r.err); else if (r && r.count === 0) alert('팀이 없는 학생이 없어요.'); });
    $('#sJoin').onchange = e => cmd('settings', { settings: { autoJoin: e.target.checked } });
    $('#sLate').onchange = e => cmd('settings', { settings: { lateMin: +e.target.value } });
    $('#sWait').onchange = e => cmd('settings', { settings: { lateWait: +e.target.value } });
    $('#sHint').onchange = e => cmd('settings', { settings: { hints: +e.target.value } });
    $('#sKey').onchange = e => cmd('settings', { settings: { keyPer: +e.target.value } });
    $('#sTime').onchange = e => cmd('settings', { settings: { timeScale: +e.target.value } });
    $('#sAdv').onchange = e => cmd('settings', { settings: { quickAdvance: e.target.checked } });
    $('#sLim').onchange = e => cmd('settings', { settings: { regularLimit: e.target.checked } });
    $('#sSig').onchange = e => cmd('settings', { settings: { signals: e.target.checked } });
    $('#sDark').onchange = e => cmd('settings', { settings: { dark: e.target.checked } });
    $('#cAuto').onclick = () => cmd('autoteams');
    $('#cStart').onclick = () => { if (OV.status === 'playing' && !confirm('게임을 처음부터 다시 시작할까요?')) return; cmd('start'); };
    $('#cPause').onclick = () => cmd(OV.status === 'paused' ? 'resume' : 'pause');
    $('#cNext').onclick = () => cmd('next');
    $('#cRestart').onclick = () => cmd('restart');
    $('#cHint').onclick = () => cmd('hint+');
    $('#cTime').onclick = () => cmd('time+');
    $('#cSay').onclick = () => { const t = prompt('학생 화면에 보낼 말 (80자까지)'); if (t) cmd('announce', { text: t }); };
    $('#cEnd').onclick = () => { if (confirm('게임을 끝내고 최종 순위를 보여 줄까요?')) cmd('end'); };
    $('#qbRe').onclick = () => { $('#qbSt').textContent = '불러오는 중…'; cmd('qbank', {}, r => { if (r && r.source) alert(r.source === 'online' ? '문제 은행에서 새로 불러왔어요.' : '문제 은행에 연결하지 못해 ' + ({ cache: '마지막 저장본', seed: '기본본', builtin: '게임 내장 문제' }[r.source] || r.source) + '을(를) 쓰고 있어요.'); }); };
    $('#cLobby').onclick = () => { if (confirm('모든 팀을 대기실로 보낼까요? (팀 편성은 그대로예요)')) cmd('lobby'); };
  }

  // ----- 관전 -----
  let W = null;
  function openWatch(team) {
    closeWatch();
    const T = OV.teams.find(t => t.id === team);
    const d = document.createElement('div'); d.id = 'watch';
    d.innerHTML = `<div class="wh"><span>👁 ${team}팀 관전 · <span id="wInfo"></span></span><button class="btn sm red" id="wX">닫기</button></div><canvas id="wcv"></canvas>`;
    document.body.appendChild(d);
    $('#wX').onclick = closeWatch;
    W = { team, V: null, sid: null, snap: null, prev: null, dyn: {}, raf: 0, names: {} };
    if (T) W.names = Object.assign({}, T.names || {});
    cmd('watch', { team });
    W.onSnap = s => { if (s.team !== W.team) return; if (s.s !== W.sid) { W.sid = s.s; const st = STAGES.find(x => x.id === s.s); W.V = window.CQmakeView(CQ.parseStage(st)); W.V.dyn = W.dyn; } s.at = performance.now(); W.prev = W.snap; W.snap = s; };
    W.onDyn = dy => { if (dy.team !== W.team) return; W.dyn = dy; if (W.V) W.V.dyn = dy; };
    socket.on('snap', W.onSnap); socket.on('dyn', W.onDyn);
    const cv = $('#wcv'), cx = cv.getContext('2d');
    const loop = now => {
      W.raf = requestAnimationFrame(loop);
      if (!W.V || !W.snap) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(cv.clientWidth * dpr)) { cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); }
      const a = W.prev || W.snap, b = W.snap; const k = Math.min(1, (now - b.at) / 70);
      const amap = {}; a.p.forEach(p => { amap[p[0]] = p; });
      const dyn = W.dyn || {};
      W.V.players = b.p.map(p => { const q = amap[p[0]] || p; return { num: p[0], ai: p[0] >= 9000, vy: p[4], x: q[1] + (p[1] - q[1]) * k, y: q[2] + (p[2] - q[2]) * k, f: p[5], pose: ['idle', 'run', 'jump', 'fall', 'push'][p[6]] || 'idle', c: p[7], conn: !!p[8], esc: (dyn.esc || []).includes(p[0]), carry: dyn.key && dyn.key.st === 'held' && dyn.key.h === p[0], name: W.names[p[0]] || '' }; });
      W.V.time = b.t + (now - b.at) / 1000; W.V.dark = 0;
      W.V.boxes = b.b.map(x => ({ id: x[0], x: x[1], y: x[2], heavy: (W.V.L.objs.filter(o => o.t === 'box' || o.t === 'heavy')[x[0]] || {}).t === 'heavy' }));
      const cw = cv.clientWidth, ch = cv.clientHeight;
      const fc = window.CQfitCam(W.V.L, cw, ch);
      const act = W.V.players.filter(p => p.conn && !p.esc);
      const mx = act.length ? act.reduce((s, p) => s + p.x, 0) / act.length : 0;
      const tx = Math.max(0, Math.min(W.V.L.W * TS - fc.vw, mx - fc.vw / 2));
      W.cam = W.cam == null ? tx : W.cam + (tx - W.cam) * 0.08;
      window.CQrender(cx, cw, ch, dpr, W.V, { x: W.cam, y: Math.max(0, W.V.L.H * TS - fc.vh), s: fc.s }, now / 1000, { small: false });
      const info = $('#wInfo'); if (info) info.textContent = stageName(b.s || W.sid) + ' · ⏱ ' + Math.floor(b.t / 60) + ':' + String(Math.floor(b.t % 60)).padStart(2, '0');
    };
    W.raf = requestAnimationFrame(loop);
  }
  function closeWatch() {
    if (!W) return;
    cancelAnimationFrame(W.raf); socket.off('snap', W.onSnap); socket.off('dyn', W.onDyn);
    cmd('watch', { team: 0 });
    const d = $('#watch'); if (d) d.remove(); W = null;
  }

  // ----- 기록 -----
  function renderRec() {
    const m = $('#tmain');
    m.innerHTML = `<div style="padding:12px 14px"><div class="box">
      <h3>📊 학생별 학습 기록 (개인 학습과 팀 기록을 따로 저장)</h3>
      <div class="row" style="justify-content:flex-start;margin-bottom:8px">
        <button class="btn sm" id="rRef">새로고침</button>
        <a class="btn sm gold" id="rCsv" href="/api/records.csv?cls=${encodeURIComponent(CLS)}&token=${encodeURIComponent(TOK)}">⬇ CSV 내려받기</a>
        <a class="btn sm steel" href="/api/backup?token=${encodeURIComponent(TOK)}">💾 전체 백업 내려받기</a>
        <label class="btn sm steel">📂 백업 올리기<input type="file" id="rUp" accept=".json" style="display:none"></label>
        <button class="btn sm red" id="rClr">이 반 기록 지우기</button>
      </div>
      <div style="overflow:auto;max-height:52vh"><table class="tt" id="rTab"></table></div></div>
      <div class="box" style="margin-top:10px"><h3>🏰 팀 스테이지 기록 (최근)</h3><div style="overflow:auto;max-height:30vh"><table class="tt" id="rTeam"></table></div></div></div>`;
    const load = () => cmd('records', {}, r => {
      if (!r || !r.rows) return;
      $('#rTab').innerHTML = '<tr><th>별명</th><th>푼 문제</th><th>정답률</th><th>첫 시도</th><th>평균 초</th>' + [7, 8, 9, 10, 11, 12].map(u => '<th>' + u + '단원</th>').join('') + '<th>자주 틀린 유형</th><th>개인 점수</th><th>탈출</th><th>발판</th><th>열쇠</th><th>상자(초)</th><th>신호</th><th>최근 틀린 문제</th></tr>' +
        r.rows.map(x => `<tr><td>${esc(x.name)}</td><td>${x.total}</td><td>${x.rate == null ? '-' : x.rate + '%'}</td><td>${x.firstTry}</td><td>${x.avgSec ?? '-'}</td>${[7, 8, 9, 10, 11, 12].map(u => `<td>${x.byUnit[u] == null ? '-' : x.byUnit[u] + '%'}</td>`).join('')}<td class="l">${esc(Object.entries(x.wrongType).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' ' + v).join(', '))}</td><td>${x.score}</td><td>${x.clears}</td><td>${x.contrib.plate || 0}</td><td>${x.contrib.key || 0}</td><td>${x.contrib.push || 0}</td><td>${x.contrib.signal || 0}</td><td class="l" style="max-width:280px;overflow:hidden;text-overflow:ellipsis">${esc((x.recentWrong || []).join(' / '))}</td></tr>`).join('');
      $('#rTeam').innerHTML = '<tr><th>시각</th><th>팀</th><th>모드</th><th>스테이지</th><th>결과</th><th>시간</th><th>팀 점수</th><th>협동 장치</th><th>탈출</th></tr>' +
        r.teams.slice().reverse().map(t => `<tr><td>${new Date(t.ts).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(t.team)}</td><td>${t.mode === 'quick' ? '빠른' : '정규'}</td><td class="l">${esc(stageName(t.stage))}</td><td>${t.success ? '✅ 성공' : '⏰ 시간'}</td><td>${Math.floor(t.time / 60)}분 ${t.time % 60}초</td><td>${t.teamPts}</td><td>${t.coop}</td><td>${t.escaped}/${t.members}</td></tr>`).join('');
    });
    $('#rRef').onclick = load;
    $('#rClr').onclick = () => { if (confirm(OV.label + ' 학습 기록과 별명 목록을 모두 지울까요?')) cmd('clearRecords', {}, load); };
    $('#rUp').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      if (!confirm('백업 파일로 별명과 기록 전체를 바꿀까요?')) return;
      const txt = await f.text();
      const r = await fetch('/api/restore?token=' + encodeURIComponent(TOK), { method: 'POST', headers: { 'content-type': 'application/json' }, body: txt });
      alert(r.ok ? '복원했어요.' : '복원하지 못했어요.'); load();
    };
    load();
  }

  // ================= TV =================
  function tvStart() {
    window.CQshow('tv');
    const cls = qs.get('tv');
    const tok = localStorage.getItem('cq_ttok');
    const box = $('#tv');
    box.innerHTML = '<div class="tvh"><span>👑 꼬마 왕관 원정대 <span id="tvCls"></span></span><span id="tvMode"></span></div><div class="tvg" id="tvg"></div><div class="tvr" id="tvr"></div>';
    socket.emit('tv:join', { cls, token: tok }, r => {
      if (!r || r.err) { box.innerHTML = '<div class="scr"><div class="card pn"><h2>📺 TV 화면</h2><p>교사 관리 화면에서 [TV 화면] 버튼으로 열어 주세요.</p></div></div>'; return; }
      $('#tvCls').textContent = '· ' + r.label;
    });
    socket.on('connect', () => socket.emit('tv:join', { cls, token: tok }));
    const views = {}; let data = null;
    socket.on('gallery', g => { data = g; data.at = performance.now(); });
    const cells = {};
    const loop = now => {
      requestAnimationFrame(loop);
      if (!data) return;
      $('#tvMode').textContent = (data.mode === 'quick' ? '빠른 총복습' : '정규 협동 탐험') + (data.status === 'paused' ? ' · ⏸ 일시정지' : '');
      const grid = $('#tvg');
      const n = data.teams.length;
      const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
      grid.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
      grid.style.gridTemplateRows = 'repeat(' + Math.max(1, Math.ceil(n / cols)) + ',1fr)';
      const ids = data.teams.map(t => t.id).join();
      if (grid.dataset.ids !== ids) {
        grid.dataset.ids = ids; grid.innerHTML = '';
        data.teams.forEach(t => { const d = document.createElement('div'); d.className = 'tvc'; d.innerHTML = '<canvas></canvas><div class="cap"><span class="a"></span><span class="b"></span></div>'; grid.appendChild(d); cells[t.id] = d; });
      }
      const dpr = Math.min(2, devicePixelRatio || 1);
      data.teams.forEach(t => {
        const d = cells[t.id]; if (!d) return;
        const cv = d.querySelector('canvas'), cx = cv.getContext('2d');
        if (cv.width !== Math.round(cv.clientWidth * dpr)) { cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); }
        if (!views[t.id] || views[t.id].sid !== t.s) { views[t.id] = window.CQmakeView(CQ.parseStage(STAGES.find(s => s.id === t.s))); views[t.id].sid = t.s; }
        const V = views[t.id];
        V.dyn = { gates: t.gates, key: { st: t.key, x: t.kx, y: t.ky, h: t.kh }, door: t.door, esc: t.esc };
        const prev = V._prev || {};
        V.players = t.p.map(p => { const q = prev[p[0]]; const x = q ? q.x + (p[1] - q.x) * 0.25 : p[1], y = q ? q.y + (p[2] - q.y) * 0.25 : p[2]; return { num: p[0], ai: p[0] >= 9000, x, y, f: p[3], c: p[4], conn: !!p[5], esc: t.esc.includes(p[0]), carry: t.key === 'held' && t.kh === p[0], name: t.names[p[0]] || '', pose: q && Math.abs(p[1] - q.x) > 0.5 ? 'run' : 'idle' }; });
        V._prev = {}; V.players.forEach(p => { V._prev[p.num] = { x: p.x, y: p.y }; });
        V.time = (t.tt || t.t) + (now - data.at) / 1000; V.dark = 0;
        V.boxes = t.b.map(x => ({ id: x[0], x: x[1], y: x[2], heavy: (V.L.objs.filter(o => o.t === 'box' || o.t === 'heavy')[x[0]] || {}).t === 'heavy' }));
        const cw = cv.clientWidth, ch = cv.clientHeight;
        const fc = window.CQfitCam(V.L, cw, ch);
        const act = V.players.filter(p => p.conn && !p.esc);
        const mx = act.length ? act.reduce((s, p) => s + p.x, 0) / act.length : V.L.exit.x * TS;
        const tx = Math.max(0, Math.min(V.L.W * TS - fc.vw, mx - fc.vw / 2));
        V.cam = V.cam == null ? tx : V.cam + (tx - V.cam) * 0.06;
        window.CQrender(cx, cw, ch, dpr, V, { x: V.cam, y: Math.max(0, V.L.H * TS - fc.vh), s: fc.s }, now / 1000, { small: true });
        const st = STAGES.find(s => s.id === t.s);
        d.querySelector('.a').textContent = '👑 ' + t.name + ' · ' + (t.idx + 1) + '/' + t.total + ' ' + (st.world === 13 ? '종합' : st.world + '단원') + ' ' + st.name;
        d.querySelector('.b').textContent = (data.mode === 'quick' ? '⏳ ' + fmt(Math.max(0, t.lim - t.t)) : '⏱ ' + fmt(t.t)) + ' · ' + t.score + '점';
      });
      const rk = data.teams.slice().sort((a, b) => b.score - a.score);
      const rkTxt = rk.map((t, i) => (i + 1) + '위 ' + t.name + ' ' + t.score).join('|');
      const tvr = $('#tvr'); if (tvr.dataset.k !== rkTxt) { tvr.dataset.k = rkTxt; tvr.innerHTML = rk.map((t, i) => '<span>' + ['🥇', '🥈', '🥉'][i] + ' ' + esc(t.name) + ' ' + t.score + '점</span>').join('').replace(/undefined/g, '🏅'); }
    };
    requestAnimationFrame(loop);
  }
  function fmt(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
})();
