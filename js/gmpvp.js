'use strict';
(function () {
  var css = document.createElement('style');
  css.textContent = '.gm{display:flex;gap:12px;align-items:center;position:relative;width:100%;background:none;border:0;padding:0;color:inherit;text-align:left;font:inherit}.gm img{width:46%;aspect-ratio:16/9;object-fit:cover;border-radius:10px}.gm b{display:block;font-size:16px;line-height:1.3;margin-top:6px}.gmtag{display:inline-block;background:#57534c;color:#fff;font-weight:800;font-size:12px;border-radius:5px;padding:3px 8px}.gmtag.live{background:#e02828}.gmbar{display:flex;justify-content:space-between;margin:4px 0 12px}.gmbar button,.gmctl button{background:#3a3733;color:#fff;border:0;border-radius:8px;padding:8px 12px;font:inherit}#gmView{position:fixed;inset:0;z-index:40;background:#262421;color:#f5f3ee;overflow:auto;padding:12px}#gmView>*{max-width:460px;margin:0 auto 10px}.gmctl{display:flex;gap:6px;justify-content:center}.gmcap{display:flex;align-items:center;gap:6px;min-height:22px}.gmcap span{display:flex}.gmcap .pc{width:20px;height:20px}.gmcap .pc+.pc{margin-left:-12px}.gmcap .pc.b{filter:drop-shadow(0 0 1px #ddd)}.gmcap b{font-size:14px;color:#bbb}.gmbar svg{width:20px;height:20px;fill:currentColor;display:block}.gmrow{display:flex;gap:6px}.gmrow .board{flex:1 1 0;min-width:0;align-self:flex-start}.gmeval{flex:0 0 22px;position:relative;background:#403d39;border-radius:4px;overflow:hidden}.gmeval i{position:absolute;left:0;right:0;bottom:0;background:#f2f1ed;transition:height .3s}.gmeval b{position:absolute;left:0;right:0;text-align:center;font-size:9px;bottom:3px;color:#222}.gmeval b.hitam{bottom:auto;top:3px;color:#fff}.gmrow .sq.mc::before{content:"";position:absolute;inset:0;background:var(--mc);opacity:.6}.gmrow .sq.hasb{overflow:visible;z-index:4}.gmrow .bdg{background:none;box-shadow:none}.gmrow .bdg img{width:100%;height:100%;display:block}.gmctl button:disabled{opacity:.4}.gmrow .board.gmcan .sq{cursor:pointer;user-select:none}';
  document.head.appendChild(css);
  var box = $('gmCard'), events = [], skew = 0, closed = '', view = null, ev = null, ply = 0, timer = null, speed = 1, heard = null;
  // coba variasi saat tonton ulang, khusus desktop (layar lebar + mouse)
  var desk = window.matchMedia('(min-width: 860px) and (pointer: fine)');
  var tri = [], sel = -1, grab = null; // langkah percobaan (UCI) setelah ply, kotak terpilih, seretan
  function canTry() { return desk.matches && !!ev && ev.status === 'done' && !!cur; }
  function curPos() { return cur.pos[cur.pos.length - 1]; }
  function movesFrom(s) { return legalMoves(curPos()).filter(function (m) { return m.from === s; }); }
  function push(m) {
    var u = uciOf(m);
    if (!tri.length && ev.moves[ply] === u) ply++; // sama dengan langkah asli: ikut partai saja
    else tri.push(u);
    sel = -1; draw();
  }
  function tryMove(from, to) {
    var ms = movesFrom(from).filter(function (m) { return m.to === to; });
    if (!ms.length) return false;
    if (ms.length === 1) push(ms[0]); else askPromoTry(ms);
    return true;
  }
  function askPromoTry(ms) {
    var white = curPos().turn === 'w', id = ev.id;
    sel = -1; draw();
    openSheet('<h3>Pilih promosi</h3><div class="promo">' + ['q', 'r', 'b', 'n'].map(function (p) {
      return '<button data-p="' + p + '" aria-label="' + ({ q: 'Menteri', r: 'Benteng', b: 'Gajah', n: 'Kuda' })[p] + '">' + pcSvg(white ? p.toUpperCase() : p) + '</button>';
    }).join('') + '</div>', {
      bind: function (root) {
        root.querySelectorAll('[data-p]').forEach(function (b) {
          b.onclick = function () {
            closeSheet();
            if (view && ev && ev.id === id) push(ms.filter(function (m) { return m.promo === b.dataset.p; })[0]);
          };
        });
      }
    });
  }
  function grabDown(e) {
    var el = e.button === 0 && canTry() && e.target.closest('.gmrow .sq');
    if (!el) return;
    e.preventDefault();
    var s = +el.dataset.s;
    stop();
    if (sel >= 0 && sel !== s && tryMove(sel, s)) return;
    if (!movesFrom(s).length) { sel = -1; draw(); return; }
    grab = { id: e.pointerId, from: s, x: e.clientX, y: e.clientY, size: el.getBoundingClientRect().width, moved: false, was: sel === s };
    sel = s; draw();
    try { view.setPointerCapture(e.pointerId); } catch (er) {}
  }
  function grabMove(e) {
    if (!grab || e.pointerId !== grab.id) return;
    var g = $('ghost');
    if (!grab.moved) {
      if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) <= 6) return;
      grab.moved = true;
      g.innerHTML = pcSvg(curPos().board[grab.from]); g.className = 'pcs-' + S.pcs;
      g.style.width = g.style.height = grab.size + 'px'; g.hidden = false;
      var src = view.querySelector('.gmrow .sq[data-s="' + grab.from + '"]');
      if (src) src.classList.add('lift');
    }
    g.style.left = (e.clientX - grab.size / 2) + 'px'; g.style.top = (e.clientY - grab.size / 2) + 'px';
  }
  function grabUp(e) {
    if (!grab || e.pointerId !== grab.id) return;
    var d = grab; grab = null; $('ghost').hidden = true;
    if (d.moved) {
      var el = document.elementFromPoint(e.clientX, e.clientY);
      el = e.type === 'pointerup' && el && el.closest('.gmrow .sq');
      var to = el ? +el.dataset.s : -1;
      if (to >= 0 && to !== d.from) { if (tryMove(d.from, to)) return; playSfx('illegal'); sel = -1; }
    } else if (d.was) sel = -1;
    draw();
  }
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
    if (!view) {
      view = document.createElement('div'); view.id = 'gmView'; document.body.appendChild(view);
      view.addEventListener('pointerdown', grabDown);
      view.addEventListener('pointermove', grabMove);
      view.addEventListener('pointerup', grabUp);
      view.addEventListener('pointercancel', grabUp);
    }
    stop();
  }
  function stop() { clearInterval(timer); timer = null; }
  function close() { stop(); ev = null; grab = null; $('ghost').hidden = true; view.remove(); view = null; }
  function head(t) { return '<div class="gmbar"><button data-a="back">Kembali</button><button data-mute><svg viewBox="0 0 24 24"></svg></button></div><h3>' + esc(t) + '</h3>'; }
  function showList() {
    open(); ev = null;
    view.innerHTML = head('Semua acara') + '<div>' + events.map(function (e) { return row(e) + '<br>'; }).join('') + '</div>';
    view.querySelector('[data-a="back"]').onclick = close; bind(view); updateMuteIcons();
  }
  function watch(id) {
    open(); ev = { id: id }; ply = 0; tri = []; sel = -1; cur = null; heard = null; lastEval = { pct: 50, txt: '' };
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
  // evalbar + penilaian langkah: dihitung Stockfish di HP penonton
  var evals = {}, cur = null, cue = null, busy = false, failedAt = 0, lastEval = { pct: 50, txt: '' };
  var ICON = CONFIG.baseUrl + '/sounds/matches_review/icon/color_move_';
  ['blunder', 'tricky'].forEach(function (k) { SFX[k] = new Audio(CONFIG.baseUrl + '/sounds/matches_review/' + k + '.mp3'); });
  function barHtml() { return '<div class="gmeval" aria-label="Evaluasi"><i style="height:' + lastEval.pct + '%"></i><b class="' + (lastEval.pct < 50 ? 'hitam' : '') + '">' + lastEval.txt + '</b></div>'; }
  function paintBar(pos, e) {
    var w = pos.turn === 'w' ? e.cp : -e.cp, mate = Math.abs(w) > 29000, n = 30000 - Math.abs(w);
    var v = mate ? { pct: w > 0 ? 100 : 0, txt: n ? 'M' + n : (w > 0 ? '1-0' : '0-1') }
      : { pct: Math.round(100 / (1 + Math.exp(-w / 250))), txt: (Math.abs(w) / 100).toFixed(1) };
    if (!legalMoves(pos).length && !mate) v = { pct: 50, txt: '½' };
    // mat di posisi akhir: yang sedang giliran yang kalah
    if (!legalMoves(pos).length && inCheck(pos)) v = pos.turn === 'w' ? { pct: 0, txt: '0-1' } : { pct: 100, txt: '1-0' };
    lastEval = v;
    var el = view.querySelector('.gmeval');
    el.firstChild.style.height = v.pct + '%'; el.lastChild.textContent = v.txt; el.lastChild.className = v.pct < 50 ? 'hitam' : '';
  }
  function keyAt(k) { return cur.uci.slice(0, k).join(' '); }
  function judged(k, prevLoss) { // langkah ke-k (mulai 1); null kalau hasil engine belum lengkap
    var before = evals[keyAt(k - 1)], after = evals[keyAt(k)];
    return before && after ? judgeMove(cur.moves[k - 1], cur.pos[k], k - 1, before, after, prevLoss) : null;
  }
  function verdict(k) {
    var prev = k > 1 ? judged(k - 1, 0) : { loss: 0 }, j = prev && judged(k, prev.loss);
    if (!j) return null;
    var m = cur.moves[k - 1], side = cur.pos[k - 1].turn, cat = j.cat;
    // "tricky": korban perwira tanpa pelindung yang belum tentu merugikan
    if (j.sac && cat !== 'brilliant' && cat !== 'book' && j.loss <= 10 && !isAtt(cur.pos[k].board, m.to, side)) cat = 'tricky';
    return cat;
  }
  function paintMark(cat) {
    var m = cur.moves[cur.moves.length - 1], info = CAT_INFO.filter(function (c) { return c[0] === cat; })[0];
    var color = info ? info[2] : '#7b61e8';
    [m.from, m.to].forEach(function (s) {
      var sq = view.querySelector('.gmrow .sq[data-s="' + s + '"]');
      sq.classList.remove('lm'); sq.classList.add('mc'); sq.style.setProperty('--mc', color);
    });
    var to = view.querySelector('.gmrow .sq[data-s="' + m.to + '"]');
    if (to.querySelector('.bdg')) return;
    // kanan atas; kolom h pindah ke kiri atas, baris 8 diturunkan supaya tidak terpotong
    to.classList.add('hasb');
    to.insertAdjacentHTML('beforeend', '<span class="bdg' + ((m.to & 7) === 7 ? ' lf' : '') + (m.to < 8 ? ' tp' : '') + '"><img src="' + ICON + (cat === 'great' ? 'great_find' : cat) + '.svg" alt="' + cat + '"></span>');
  }
  function refresh() {
    if (!view || !cur || !view.querySelector('.gmeval')) return;
    var k = cur.moves.length, e = evals[keyAt(k)];
    if (e) paintBar(cur.pos[k], e);
    var cat = k ? verdict(k) : null;
    if (cat) {
      paintMark(cat);
      if (cue === keyAt(k)) { cue = null; if (cat === 'blunder' || cat === 'tricky' || cat === 'brilliant') playSfx(cat); }
    }
    // cari posisi yang belum dinilai: sekarang dulu, lalu dua sebelumnya
    for (var i = k; i >= Math.max(0, k - 2); i--) if (!evals[keyAt(i)]) return analyse(i);
  }
  function analyse(i) {
    var pos = cur.pos[i], key = keyAt(i), list = cur.uci.slice(0, i);
    if (!legalMoves(pos).length) { evals[key] = { cp: inCheck(pos) ? -30000 : 0, best: '' }; return refresh(); }
    if (busy || Date.now() - failedAt < 15000) return;
    busy = true;
    (SF.state === 'ready' && SF.w ? Promise.resolve() : sfLoad()).then(function () { return sfEval(list, 400); })
      .then(function (r) { busy = false; evals[key] = r; refresh(); }, function () { busy = false; failedAt = Date.now(); });
  }
  // PGN lengkap dengan notasi aljabar (SAN)
  function livePgn() {
    var pos = fromFEN(START_FEN), body = [];
    ev.moves.forEach(function (u, i) {
      var legal = legalMoves(pos), m = legal.find(function (x) { return uciOf(x) === u; });
      if (!m) return;
      body.push((i % 2 ? '' : (i / 2 + 1) + '. ') + toSAN(pos, m, legal));
      pos = makeMove(pos, m);
    });
    var res = ev.result === 'w' ? '1-0' : ev.result === 'b' ? '0-1' : ev.result === 'd' ? '1/2-1/2' : '*';
    var d = new Date(ev.start_at), two = function (x) { return ('0' + x).slice(-2); };
    var tags = [['Event', ev.title], ['Site', 'ViChess'], ['Date', d.getFullYear() + '.' + two(d.getMonth() + 1) + '.' + two(d.getDate())], ['Round', '-'],
      ['White', ev.white.name], ['Black', ev.black.name], ['Result', res],
      ['WhiteTitle', ev.white.title], ['BlackTitle', ev.black.title], ['WhiteElo', ev.white.elo], ['BlackElo', ev.black.elo]];
    var head = tags.filter(function (t) { return t[1]; }).map(function (t) {
      return '[' + t[0] + ' "' + String(t[1]).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]';
    }).join('\n');
    // baris langkah maksimal 80 karakter, sesuai standar PGN
    var text = body.concat(res).join(' ').replace(/(.{1,79})(\s+|$)/g, '$1\n').trim();
    return head + '\n\n' + text + '\n';
  }
  function copyPgn() {
    var txt = livePgn(), ok = function () { toast('PGN disalin.'); };
    // cadangan untuk browser dalam aplikasi yang memblokir clipboard API
    function fallback() {
      var t = document.createElement('textarea'), done = false;
      t.value = txt; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t); t.select();
      try { done = document.execCommand('copy'); } catch (e) {}
      t.remove();
      if (done) ok(); else toast('Gagal menyalin.');
    }
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, fallback);
    else fallback();
  }
  function draw() {
    var pos = fromFEN(START_FEN), hl = [], got = { w: [], b: [] }, snd = null, line = { pos: [pos], moves: [], uci: [] };
    var alt = []; // notasi langkah percobaan
    ev.moves.slice(0, ply).concat(tri).forEach(function (u, i) {
      var legal = legalMoves(pos), m = legal.find(function (x) { return uciOf(x) === u; });
      if (!m) return;
      var side = pos.turn;
      if (i >= ply) alt.push((i % 2 ? (alt.length ? '' : ((i + 1) / 2) + '... ') : (i / 2 + 1) + '. ') + toSAN(pos, m, legal));
      if (m.cap) got[side].push(m.cap.toLowerCase());
      snd = { m: m, pos: pos, side: side };
      pos = makeMove(pos, m); hl = [m.from, m.to];
      line.pos.push(pos); line.moves.push(m); line.uci.push(u);
    });
    // pakai papan & buah yang sama dengan layar game (tema ikut pengaturan)
    var bd = evtActive ? ['ev', '', '', '', evtActive.board] : pick(BOARDS, S.board);
    var targets = {};
    if (sel >= 0) legalMoves(pos).forEach(function (m) { if (m.from === sel) targets[m.to] = m.cap ? ' t hp' : ' t'; });
    var cells = pos.board.map(function (p, i) {
      return '<div data-s="' + i + '" class="sq ' + (((i & 7) + (i >> 3)) % 2 ? 'd' : 'l') + (S.hlLast && hl.indexOf(i) >= 0 ? ' lm' : '') + (sel === i ? ' sel' : '') + (targets[i] || '') + '">' + (p ? pcSvg(p) : '') + '</div>';
    }).join('');
    var done = ev.status === 'done', end = done && !tri.length && ply === ev.moves.length;
    var info = ev.status === 'soon' ? 'Mulai dalam ' + left(ev) : end ? (ev.result === 'd' ? 'Remis' : (ev.result === 'w' ? ev.white.name : ev.black.name) + ' menang') + ' · ' + (REASON[ev.reason] || 'Batas langkah') : 'Langkah ' + ply;
    if (tri.length) info = 'Variasi: ' + alt.join(' ') + (legalMoves(pos).length ? '' : inCheck(pos) ? ' · Skakmat' : ' · Pat');
    view.innerHTML = head(ev.title) + '<div>' + tag(ev) + '</div>' + name(ev.black) + caps('b', got, pos.board) + '<div class="gmrow">' + barHtml() + '<div class="board' + (done && desk.matches ? ' gmcan' : '') + ' bd-' + bd[0] + ' pcs-' + S.pcs + '" style="' + (bd[2] ? '--sq-l:' + bd[2] + ';--sq-d:' + bd[3] : '') + '">' + cells + '</div></div>' + name(ev.white) + caps('w', got, pos.board) + '<div role="status">' + esc(info) + '</div>' +
      (done ? '<div class="gmctl"><button data-a="first" aria-label="Awal">⏮</button><button data-a="prev" aria-label="Mundur">◀</button><button data-a="play">' + (timer ? 'Jeda' : 'Putar') + '</button><button data-a="next" aria-label="Maju"' + (tri.length ? ' disabled' : '') + '>▶</button><button data-a="speed">' + speed + 'x</button></div><div class="gmctl"><button data-a="pgn">Salin PGN</button>' + (tri.length ? '<button data-a="line">↩ Kembali ke partai</button>' : '') + '</div>' : '');
    applyBoardImg(view.querySelector('.board'), bd, false);
    updateMuteIcons();
    // bunyi cuma kalau ada langkah maju (bukan saat baru dibuka atau mundur)
    if (ev.moves) {
      var len = line.moves.length;
      if (heard !== null && len > heard && snd) cue = line.uci.join(' ');
      if (heard !== null && len > heard && snd) playMoveSound(snd.m, toSAN(snd.pos, snd.m, legalMoves(snd.pos)), snd.side === 'w');
      heard = len;
    }
    cur = line;
    if (ev.moves && ev.status !== 'soon') refresh();
    var act = {
      back: close,
      pgn: copyPgn,
      first: function () { stop(); ply = 0; tri = []; },
      prev: function () { stop(); if (tri.length) tri.pop(); else ply = Math.max(0, ply - 1); },
      next: function () { stop(); ply = Math.min(ev.moves.length, ply + 1); },
      line: function () { tri = []; },
      play: function () { if (timer) stop(); else { tri = []; if (ply === ev.moves.length) ply = 0; run(); } },
      speed: function () { speed = speed === 4 ? 1 : speed * 2; if (timer) { stop(); run(); } }
    };
    view.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { sel = -1; act[b.dataset.a](); if (view && ev) draw(); }; });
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
