'use strict';
(function () {
  var css = document.createElement('style');
  css.textContent = '.gm{display:flex;gap:12px;align-items:center;position:relative;width:100%;background:none;border:0;padding:0;color:inherit;text-align:left;font:inherit}.gm img{width:46%;aspect-ratio:16/9;object-fit:cover;border-radius:10px}.gm b{display:block;font-size:16px;line-height:1.3;margin-top:6px}.gmtag{display:inline-block;background:#57534c;color:#fff;font-weight:800;font-size:12px;border-radius:5px;padding:3px 8px}.gmtag.live{background:#e02828}.gmbar{display:flex;justify-content:space-between;margin:4px 0 12px}.gmbar button,.gmctl button{background:#3a3733;color:#fff;border:0;border-radius:8px;padding:8px 12px;font:inherit}#gmView{position:fixed;inset:0;z-index:40;background:#262421;color:#f5f3ee;overflow:auto;padding:12px}#gmView>*{max-width:460px;margin:0 auto 10px}.gmctl{display:flex;gap:6px;justify-content:center}.gmcap{display:flex;align-items:center;gap:6px;min-height:22px}.gmcap span{display:flex}.gmcap .pc{width:20px;height:20px}.gmcap .pc+.pc{margin-left:-12px}.gmcap .pc.b{filter:drop-shadow(0 0 1px #ddd)}.gmcap b{font-size:14px;color:#bbb}.gmbar svg{width:20px;height:20px;fill:currentColor;display:block}.gmrow{display:flex;gap:6px}.gmrow .board{flex:1 1 0;min-width:0;align-self:flex-start}.gmeval{flex:0 0 22px;position:relative;background:#403d39;border-radius:4px;overflow:hidden}.gmeval i{position:absolute;left:0;right:0;bottom:0;background:#f2f1ed;transition:height .3s}.gmeval b{position:absolute;left:0;right:0;text-align:center;font-size:9px;bottom:3px;color:#222}.gmeval b.hitam{bottom:auto;top:3px;color:#fff}';
  document.head.appendChild(css);
  var box = $('gmCard'), events = [], skew = 0, closed = '', view = null, ev = null, ply = 0, timer = null, speed = 1, heard = null;
  var LABEL = { soon: 'SEGERA', live: 'LIVE', done: 'SELESAI' };
  function get(id) {
    return fetch('/api/livegmpvp' + (id ? '?id=' + id : '')).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { skew = Date.parse(j.now) - Date.now(); return j.events; });
  }
  function left(e) {
    var s = Math.max(0, Math.ceil((Date.parse(e.start_at) - Date.now() - skew) / 1000));
    return [s / 3600, s % 3600 / 60, s % 60].map(function (n) { return ('0' + Math.floor(n)).slice(-2); }).join(':');
  }
  function tag(e) { return '<span class="gmtag ' + e.status + '">' + LABEL[e.status] + (e.status === 'soon' ? ' ' + left(e) : '') + '</span>'; }
  function row(e) { return '<button class="gm" data-id="' + e.id + '"><img src="' + esc(e.banner) + '" alt=""><span>' + tag(e) + '<b>' + esc(e.title) + '</b>' + (e.status === 'done' ? '<small>Tonton ulang</small>' : '') + '</span></button>'; }
  function bind(root) { root.querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { watch(b.dataset.id); }; }); }
  var last = '';
  function card() {
    // events urut start_at terbaru dulu
    var e = events.find(function (x) { return x.status === 'live'; }) || events.filter(function (x) { return x.status === 'soon'; }).pop() || events[0];
    var html = !e ? '' : (closed === e.id + e.status ? '' : row(e)) + '<div class="gmbar"><button data-a="all">Semua acara</button>' + (closed === e.id + e.status ? '' : '<button data-a="x" aria-label="Tutup kartu">✕</button>') + '</div>';
    if (html === last) return;
    box.innerHTML = last = html; bind(box);
    var x = box.querySelector('[data-a="x"]'), a = box.querySelector('[data-a="all"]');
    if (x) x.onclick = function () { closed = e.id + e.status; card(); };
    if (a) a.onclick = showList;
  }
  function open() {
    if (!view) { view = document.createElement('div'); view.id = 'gmView'; document.body.appendChild(view); }
    stop();
  }
  function stop() { clearInterval(timer); timer = null; }
  function close() { stop(); ev = null; view.remove(); view = null; }
  function head(t) { return '<div class="gmbar"><button data-a="back">Kembali</button><button data-mute><svg viewBox="0 0 24 24"></svg></button></div><h3>' + esc(t) + '</h3>'; }
  function showList() {
    open(); ev = null;
    view.innerHTML = head('Semua acara') + '<div>' + events.map(function (e) { return row(e) + '<br>'; }).join('') + '</div>';
    view.querySelector('[data-a="back"]').onclick = close; bind(view);
  }
  function watch(id) {
    open(); ev = { id: id }; ply = 0; heard = null; lastEval = { pct: 50, txt: '' };
    view.innerHTML = head('Memuat...'); view.querySelector('[data-a="back"]').onclick = close;
    load(true);
  }
  function load(first) {
    var id = ev.id;
    get(id).then(function (l) {
      if (!ev || ev.id !== id || !l[0]) return;
      var follow = l[0].status !== 'done' || (!first && ev.status !== 'done');
      ev = l[0]; if (follow) ply = ev.moves.length;
      draw();
    }).catch(function () { if (first) toast('Acara gagal dimuat.'); });
  }
  function name(p) { return '<div><span class="ttlchip t-' + esc(p.title) + '">' + esc(p.title) + '</span> ' + esc(p.name) + ' (' + p.elo + ')</div>'; }
  // buah yang dimakan `side`, plus selisih materi kalau dia unggul
  var NILAI = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  function caps(side, got, board) {
    var html = Object.keys(NILAI).map(function (t) {
      var n = got[side].filter(function (x) { return x === t; }).length, ch = side === 'w' ? t : t.toUpperCase();
      return n ? '<span>' + new Array(n + 1).join(pcSvg(ch)) + '</span>' : '';
    }).join('');
    var d = board.reduce(function (a, p) { return a + (p ? (NILAI[p.toLowerCase()] || 0) * (isW(p) ? 1 : -1) : 0); }, 0);
    if (side === 'b') d = -d;
    return '<div class="gmcap">' + html + (d > 0 ? '<b>+' + d + '</b>' : '') + '</div>';
  }
  // evalbar: dihitung Stockfish di HP penonton, satu posisi sekali jalan
  var evals = {}, want = null, busy = false, lastEval = { pct: 50, txt: '' };
  function barHtml() { return '<div class="gmeval" aria-label="Evaluasi"><i style="height:' + lastEval.pct + '%"></i><b class="' + (lastEval.pct < 50 ? 'hitam' : '') + '">' + lastEval.txt + '</b></div>'; }
  function paint(v) {
    lastEval = v;
    var el = view && view.querySelector('.gmeval');
    if (!el) return;
    el.firstChild.style.height = v.pct + '%'; el.lastChild.textContent = v.txt; el.lastChild.className = v.pct < 50 ? 'hitam' : '';
  }
  function analyse(w, job) {
    return new Promise(function (ok) {
      var cp = 0, mate = null, sign = job.turn === 'w' ? 1 : -1, t = setTimeout(end, 8000);
      function end() { clearTimeout(t); w.onmessage = sfOnMsg; ok(); }
      w.onmessage = function (e) {
        var l = String(e.data), m = /score (cp|mate) (-?\d+)/.exec(l);
        if (m) { if (m[1] === 'cp') { cp = sign * m[2]; mate = null; } else mate = sign * m[2]; }
        if (/^bestmove/.test(l)) {
          var v = mate !== null ? { pct: mate > 0 ? 100 : 0, txt: 'M' + Math.abs(mate) }
            : { pct: Math.round(100 / (1 + Math.exp(-cp / 250))), txt: (Math.abs(cp) / 100).toFixed(1) };
          evals[job.key] = v; end();
        }
      };
      w.postMessage('setoption name UCI_LimitStrength value false');
      w.postMessage('position startpos' + (job.key ? ' moves ' + job.key : ''));
      w.postMessage('go movetime 500');
    });
  }
  function pump() {
    if (busy || !want) return;
    var job = want; want = null; busy = true;
    sfLoad().then(function () {
      // antre di rantai yang sama dengan bot supaya perintah tidak tabrakan
      var p = SF.chain.then(function () { return analyse(SF.w, job); });
      SF.chain = p.then(function () {}, function () {});
      return p;
    }).then(function () {
      busy = false;
      if (want) pump(); else if (evals[job.key]) paint(evals[job.key]);
    }, function () { busy = false; });
  }
  function evaluate(pos) {
    var key = ev.moves.slice(0, ply).join(' ');
    if (!legalMoves(pos).length) return paint(!inCheck(pos) ? { pct: 50, txt: '½' } : pos.turn === 'w' ? { pct: 0, txt: '0-1' } : { pct: 100, txt: '1-0' });
    if (evals[key]) { want = null; return paint(evals[key]); }
    want = { key: key, turn: pos.turn }; pump();
  }
  function draw() {
    var pos = fromFEN(START_FEN), hl = [], got = { w: [], b: [] }, snd = null;
    ev.moves.slice(0, ply).forEach(function (u) {
      var m = legalMoves(pos).find(function (x) { return uciOf(x) === u; });
      if (!m) return;
      var side = pos.turn;
      if (m.cap) got[side].push(m.cap.toLowerCase());
      snd = { m: m, pos: pos, side: side };
      pos = makeMove(pos, m); hl = [m.from, m.to];
    });
    // pakai papan & buah yang sama dengan layar game (tema ikut pengaturan)
    var bd = evtActive ? ['ev', '', '', '', evtActive.board] : pick(BOARDS, S.board);
    var cells = pos.board.map(function (p, i) {
      return '<div class="sq ' + (((i & 7) + (i >> 3)) % 2 ? 'd' : 'l') + (S.hlLast && hl.indexOf(i) >= 0 ? ' lm' : '') + '">' + (p ? pcSvg(p) : '') + '</div>';
    }).join('');
    var done = ev.status === 'done', end = done && ply === ev.moves.length;
    var info = ev.status === 'soon' ? 'Mulai dalam ' + left(ev) : end ? (ev.result === 'd' ? 'Remis' : (ev.result === 'w' ? ev.white.name : ev.black.name) + ' menang') + ' · ' + (REASON[ev.reason] || 'Batas langkah') : 'Langkah ' + ply;
    view.innerHTML = head(ev.title) + '<div>' + tag(ev) + '</div>' + name(ev.black) + caps('b', got, pos.board) + '<div class="gmrow">' + barHtml() + '<div class="board bd-' + bd[0] + ' pcs-' + S.pcs + '" style="' + (bd[2] ? '--sq-l:' + bd[2] + ';--sq-d:' + bd[3] : '') + '">' + cells + '</div></div>' + name(ev.white) + caps('w', got, pos.board) + '<div role="status">' + esc(info) + '</div>' +
      (done ? '<div class="gmctl"><button data-a="first" aria-label="Awal">⏮</button><button data-a="prev" aria-label="Mundur">◀</button><button data-a="play">' + (timer ? 'Jeda' : 'Putar') + '</button><button data-a="next" aria-label="Maju">▶</button><button data-a="speed">' + speed + 'x</button></div>' : '');
    applyBoardImg(view.querySelector('.board'), bd, false);
    updateMuteIcons();
    if (ev.moves && ev.status !== 'soon') evaluate(pos);
    // bunyi cuma kalau ada langkah maju (bukan saat baru dibuka atau mundur)
    if (ev.moves) {
      if (heard !== null && ply > heard && snd) playMoveSound(snd.m, toSAN(snd.pos, snd.m, legalMoves(snd.pos)), snd.side === 'w');
      heard = ply;
    }
    var act = {
      back: close,
      first: function () { stop(); ply = 0; },
      prev: function () { stop(); ply = Math.max(0, ply - 1); },
      next: function () { stop(); ply = Math.min(ev.moves.length, ply + 1); },
      play: function () { if (timer) stop(); else { if (ply === ev.moves.length) ply = 0; run(); } },
      speed: function () { speed = speed === 4 ? 1 : speed * 2; if (timer) { stop(); run(); } }
    };
    view.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { act[b.dataset.a](); if (view && ev) draw(); }; });
  }
  function run() { timer = setInterval(function () { if (ply < ev.moves.length) ply++; if (ply >= ev.moves.length) stop(); draw(); }, 1200 / speed); }
  var n = 0;
  setInterval(function () {
    n++;
    if (document.hidden) return;
    if (ev && ev.status && ev.status !== 'done') { if (n % 2 === 0) load(); else if (ev.status === 'soon') draw(); }
    if (!view && !$('s-home').hidden) {
      if (n % 3 === 0) get().then(function (l) { events = l; card(); }).catch(function () {});
      else card();
    }
  }, 1000);
  get().then(function (l) { events = l; card(); }).catch(function () {});
})();
