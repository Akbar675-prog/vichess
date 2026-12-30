'use strict';
(function () {
  var css = document.createElement('style');
  css.textContent = '.gm{display:flex;gap:12px;align-items:center;position:relative;width:100%;background:none;border:0;padding:0;color:inherit;text-align:left;font:inherit}.gm img{width:46%;aspect-ratio:16/9;object-fit:cover;border-radius:10px}.gm b{display:block;font-size:16px;line-height:1.3;margin-top:6px}.gmtag{display:inline-block;background:#57534c;color:#fff;font-weight:800;font-size:12px;border-radius:5px;padding:3px 8px}.gmtag.live{background:#e02828}.gmbar{display:flex;justify-content:space-between;margin:4px 0 12px}.gmbar button,.gmctl button{background:#3a3733;color:#fff;border:0;border-radius:8px;padding:8px 12px;font:inherit}#gmView{position:fixed;inset:0;z-index:40;background:#262421;color:#f5f3ee;overflow:auto;padding:12px}#gmView>*{max-width:460px;margin:0 auto 10px}.gmb{display:grid;grid-template-columns:repeat(8,1fr);aspect-ratio:1;container-type:inline-size}.gmb div{display:flex;align-items:center;justify-content:center;font-size:9.5cqw;line-height:1;background:#ebecd0;min-width:0;overflow:hidden}.gmb .d{background:#739552}.gmb .hl{box-shadow:inset 0 0 0 100px rgba(255,235,60,.45)}.gmb .pw{color:#fff;text-shadow:0 0 2px #000,0 0 2px #000}.gmb .pb{color:#111}.gmctl{display:flex;gap:6px;justify-content:center}';
  document.head.appendChild(css);
  var box = $('gmCard'), events = [], skew = 0, closed = '', view = null, ev = null, ply = 0, timer = null, speed = 1;
  var LABEL = { soon: 'SEGERA', live: 'LIVE', done: 'SELESAI' };
  var GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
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
  function head(t) { return '<div class="gmbar"><button data-a="back">Kembali</button></div><h3>' + esc(t) + '</h3>'; }
  function showList() {
    open(); ev = null;
    view.innerHTML = head('Semua acara') + '<div>' + events.map(function (e) { return row(e) + '<br>'; }).join('') + '</div>';
    view.querySelector('[data-a="back"]').onclick = close; bind(view);
  }
  function watch(id) {
    open(); ev = { id: id }; ply = 0;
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
  function draw() {
    var pos = fromFEN(START_FEN), hl = [];
    ev.moves.slice(0, ply).forEach(function (u) {
      var m = legalMoves(pos).find(function (x) { return uciOf(x) === u; });
      if (m) { pos = makeMove(pos, m); hl = [m.from, m.to]; }
    });
    var cells = pos.board.map(function (p, i) {
      return '<div class="' + (((i & 7) + (i >> 3)) % 2 ? 'd ' : '') + (hl.indexOf(i) >= 0 ? 'hl ' : '') + (p ? (isW(p) ? 'pw' : 'pb') : '') + '">' + (p ? GLYPH[p.toLowerCase()] + '\uFE0E' : '') + '</div>';
    }).join('');
    var done = ev.status === 'done', end = done && ply === ev.moves.length;
    var info = ev.status === 'soon' ? 'Mulai dalam ' + left(ev) : end ? (ev.result === 'd' ? 'Remis' : (ev.result === 'w' ? ev.white.name : ev.black.name) + ' menang') + ' · ' + (REASON[ev.reason] || 'Batas langkah') : 'Langkah ' + ply;
    view.innerHTML = head(ev.title) + '<div>' + tag(ev) + '</div>' + name(ev.black) + '<div class="gmb">' + cells + '</div>' + name(ev.white) + '<div role="status">' + esc(info) + '</div>' +
      (done ? '<div class="gmctl"><button data-a="first" aria-label="Awal">⏮</button><button data-a="prev" aria-label="Mundur">◀</button><button data-a="play">' + (timer ? 'Jeda' : 'Putar') + '</button><button data-a="next" aria-label="Maju">▶</button><button data-a="speed">' + speed + 'x</button></div>' : '');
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
