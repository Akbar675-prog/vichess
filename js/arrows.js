'use strict';
/* Panah dan tanda kotak dengan klik kanan, seperti di chess.com. Khusus mouse.
   Klik kanan satu kotak = tandai. Tahan klik kanan lalu geser = panah.
   Shift = hijau, Ctrl = merah, Alt = biru. Klik kiri di papan = hapus semua.
   Tanda juga hilang kalau posisi bidak berubah. */
(function () {
  var BOARD_SEL = '#board, #rpBoard, #svBoard, .gmrow .board';
  var marks = {};   // per papan: { sig, arrows: {'dari-ke': warna}, squares: {kotak: warna} }
  var start = null; // kotak tempat klik kanan ditekan

  /* Kotak di bawah kursor. Nomor 0..63 menurut tampilan, jadi papan terbalik tidak perlu diurus. */
  function at(e) {
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var board = el && el.closest(BOARD_SEL);
    if (!board) return null;
    var sq = el.closest('.sq');
    return { board: board, key: board.id || 'gm', i: sq ? squares(board).indexOf(sq) : -1 };
  }
  function squares(board) { return [].slice.call(board.querySelectorAll(':scope > .sq')); }
  function find(key) { return key === 'gm' ? document.querySelector('.gmrow .board') : $(key); }
  function signature(board) {
    return squares(board).map(function (sq) {
      var p = sq.querySelector('.pc');
      if (!p) return '';
      var use = p.querySelector('use');
      return p.getAttribute('class') + (p.getAttribute('src') || (use && use.getAttribute('href')));
    }).join('|');
  }

  function arrowSvg(from, to, color) {
    var a = [from % 8 + .5, Math.floor(from / 8) + .5], z = [to % 8 + .5, Math.floor(to / 8) + .5];
    var dx = Math.abs(z[0] - a[0]), dy = Math.abs(z[1] - a[1]), pts = [a];
    if (dx * dy === 2) pts.push(dx > dy ? [z[0], a[1]] : [a[0], z[1]]); // lompatan kuda: bentuk L
    function unit(p, q) { var l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }
    var u = unit(pts[pts.length - 1], z), v = unit(a, pts[1] || z);
    var base = [z[0] - u[0] * .45, z[1] - u[1] * .45];
    pts[0] = [a[0] + v[0] * .32, a[1] + v[1] * .32];
    pts.push(base);
    return '<g opacity=".8"><polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color + '" stroke-width=".18"/>' +
      '<polygon fill="' + color + '" points="' + [z, [base[0] - u[1] * .28, base[1] + u[0] * .28], [base[0] + u[1] * .28, base[1] - u[0] * .28]].join(' ') + '"/></g>';
  }

  function paint(board, m) {
    board.querySelectorAll('.ann-arr, .ann-hl').forEach(function (el) { el.remove(); });
    if (!m) return;
    var sqs = squares(board);
    Object.keys(m.squares).forEach(function (i) {
      var d = document.createElement('div');
      d.className = 'ann-hl'; d.style.background = m.squares[i];
      sqs[i].insertBefore(d, sqs[i].firstChild); // di bawah bidak
    });
    var svg = Object.keys(m.arrows).map(function (k) {
      var p = k.split('-');
      return arrowSvg(+p[0], +p[1], m.arrows[k]);
    }).join('');
    board.insertAdjacentHTML('beforeend', '<svg class="ann-arr" viewBox="0 0 8 8" aria-hidden="true">' + svg + '</svg>');
  }

  function clear(key) {
    if (!marks[key]) return;
    delete marks[key];
    var board = find(key);
    if (board) paint(board, null);
  }

  function toggle(board, key, from, to, e) {
    var sig = signature(board), m = marks[key];
    if (!m || m.sig !== sig) m = marks[key] = { sig: sig, arrows: {}, squares: {} };
    var arrow = from !== to;
    var color = e.shiftKey ? '#9fcf3f' : (e.ctrlKey || e.metaKey) ? '#f0503c' : e.altKey ? '#48c1f9' : arrow ? '#ffaa00' : '#eb6150';
    var set = arrow ? m.arrows : m.squares, id = arrow ? from + '-' + to : from;
    if (set[id] === color) delete set[id]; else set[id] = color;
    paint(board, m);
  }

  /* klik kiri (atau ketukan) menghapus; capture supaya jalan sebelum papan digambar ulang */
  document.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    var t = at(e);
    if (t) clear(t.key);
  }, true);

  /* mousedown, bukan pointerdown: tetap terpicu saat klik kiri masih ditahan */
  document.addEventListener('mousedown', function (e) {
    if (e.button !== 2) return;
    start = null;
    var t = at(e);
    if (!t || t.i < 0) return;
    e.preventDefault();
    if (t.key === 'board' && G) {
      // klik kanan membatalkan bidak yang sedang diseret dan langkah antisipasi
      if (drag) { drag = null; $('ghost').hidden = true; renderBoard(); return; }
      if (G.pre.length) { G.pre = []; renderBoard(); return; }
    }
    start = t;
  }, true);

  document.addEventListener('mouseup', function (e) {
    if (e.button !== 2 || !start) return;
    var s = start, t = at(e);
    start = null;
    var board = find(s.key);
    if (t && t.key === s.key && t.i >= 0 && board) toggle(board, s.key, s.i, t.i, e);
  }, true);

  document.addEventListener('contextmenu', function (e) { if (at(e)) e.preventDefault(); });

  /* papan digambar ulang: pasang lagi kalau posisinya sama, buang kalau sudah berubah */
  new MutationObserver(function () {
    Object.keys(marks).forEach(function (key) {
      var board = find(key);
      if (!board) { if (key === 'gm') delete marks[key]; return; }
      if (signature(board) !== marks[key].sig) clear(key);
      else if (!board.querySelector(':scope > .ann-arr')) paint(board, marks[key]);
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
