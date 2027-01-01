'use strict';
function botTurn() { return G && !G.over && G.mode !== 'friend' && G.mode !== 'online' && G.pos.turn !== G.you; }
function startGame(o) {
  var you = o.you || (Math.random() < 0.5 ? 'w' : 'b'), names = {}, elos = {};
  if (o.mode === 'friend') { you = 'w'; names = { w: 'Pemain 1', b: 'Pemain 2' }; elos = { w: 'Putih', b: 'Hitam' }; }
  else if (o.mode === 'online') { names = o.names; elos = o.elos; }
  else {
    var oc = you === 'w' ? 'b' : 'w';
    names[you] = (profile.title ? profile.title + ' ' : '') + profile.name; elos[you] = fmtElo(profile);
    names[oc] = o.mode === 'rated' ? 'ViBot ' + o.lv.name : o.lv.name; elos[oc] = String(o.lv.elo);
  }
  var pos = fromFEN(START_FEN);
  if (G && G.timer) clearTimeout(G.timer);
  /* detik; 0 = tanpa waktu */
  var tc = o.mode === 'bot' ? botTc : o.mode === 'friend' || o.mode === 'online' ? pvpTc : 600;
  var ms = (tc || 600) * 1000;
  G = {
    tc: tc, mode: o.mode, lv: o.lv || null, you: you, pos: pos, legal: legalMoves(pos), hist: [], keys: [posKey(pos)],
    clocks: { w: ms, b: ms }, last: Date.now(), over: null, sel: -1, targets: [], thinking: false, promo: false,
    token: 0, helps: 0, crowns: 0, timer: null, names: names, elos: elos, flip: o.mode !== 'friend' && you === 'b',
    pre: [], pend: -1, anim: null,
    w60: { w: ms <= 60000, b: ms <= 60000 },
    w10: { w: ms <= 10000, b: ms <= 10000 }
  };
  $('gKind').textContent = o.mode === 'online' ? 'Online · Dinilai' : o.mode === 'rated' ? 'Dinilai' : 'Tidak dinilai';
  $('acUndo').hidden = o.mode === 'rated' || o.mode === 'online';
  evtActive = (o.lv && o.lv.event && EVENTS[o.lv.event]) ? EVENTS[o.lv.event] : null;
  show('game'); renderGame();
  if (o.mode === 'online') { G.mid = o.mid; G.oppAv = o.oppAv; onlineBoot(o.row); return; }
  if (botTurn()) scheduleBot();
}

function fmtClock(ms) {
  if (ms > 0 && ms < 10000) return (Math.ceil(ms / 100) / 10).toFixed(1);
  var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60), r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}
function renderClocks() {
  if (!G) return;
  var top = G.flip ? 'w' : 'b', bot = G.flip ? 'b' : 'w';
  [['tClock', top], ['bClock', bot]].forEach(function (p) {
    var el = $(p[0]), c = p[1];
    el.textContent = G.tc ? fmtClock(G.clocks[c]) : '∞';
    el.className = 'clock' + (!G.over && G.pos.turn === c ? ' on' : '') + (G.tc && G.clocks[c] < Math.min(30000, G.tc * 200) ? ' low' : '');
    if (el.parentNode) el.parentNode.classList.toggle('turn', !G.over && G.pos.turn === c);
  });
}
function setAv(id, side) {
  var el = $(id);
  if (G.mode === 'online') { el.className = 'av sm'; el.innerHTML = side === G.you ? avInner(profile) : (G.oppAv ? '<img src="' + esc(G.oppAv) + '" alt="">' : esc(initial(G.names[side]))); return; }
  if (G.mode !== 'friend' && side !== G.you) { el.className = 'av sm bot'; el.innerHTML = avatarSvg(G.lv); }
  else { el.className = 'av sm'; if (G.mode !== 'friend') el.innerHTML = avInner(profile); else el.textContent = initial(G.names[side]); }
}
function nameHtml(side) {
  if (G.mode !== 'friend' && side === G.you && profile && profile.title) return chip(profile) + esc(profile.name);
  return esc(G.names[side]);
}
function renderBars() {
  var top = G.flip ? 'w' : 'b', bot = G.flip ? 'b' : 'w';
  var hide = S.hideRating && G.mode !== 'friend';
  $('tName').innerHTML = nameHtml(top); $('tElo').textContent = hide ? '••••' : G.elos[top]; setAv('tAv', top);
  $('bName').innerHTML = nameHtml(bot); $('bElo').textContent = hide ? '••••' : G.elos[bot]; setAv('bAv', bot);
}
function renderBoard() {
  var b = G.pos.board, vb = G.pre.length ? vboard() : b, pms = {}, lm = G.hist.length ? G.hist[G.hist.length - 1].m : null, html = '', r, f, x, y, s, p, cls;
  G.pre.forEach(function (m) { pms[m.from] = 1; pms[m.to] = 1; });
  var chkSq = inCheck(G.pos) ? findKing(b, G.pos.turn === 'w') : -1;
  for (r = 0; r < 8; r++) {
    for (f = 0; f < 8; f++) {
      x = G.flip ? 7 - f : f; y = G.flip ? 7 - r : r; s = y * 8 + x; p = vb[s];
      cls = 'sq ' + (((x + y) & 1) ? 'd' : 'l');
      if (lm && S.hlLast && (s === lm.from || s === lm.to)) cls += ' lm';
      if (s === G.sel) cls += ' sel';
      if (s === chkSq) cls += ' chk';
      if (pms[s]) cls += ' pm';
      if (G.pend && (s === G.pend.from || s === G.pend.to)) cls += ' pend';
      if (S.showLegal && G.targets.indexOf(s) >= 0) cls += ' t' + (p ? ' hp' : '');
      html += '<button class="' + cls + '" data-s="' + s + '" aria-label="' + sqn(s) + (p ? ' ' + p : '') + '">' +
        (f === 0 ? '<span class="co r">' + (8 - y) + '</span>' : '') +
        (r === 7 ? '<span class="co f">' + FILES[x] + '</span>' : '') +
        (p ? pcSvg(p) : '') + '</button>';
    }
  }
  $('board').innerHTML = html;
  applyLook();
  var bdSel = evtActive ? ['ev', '', '', '', evtActive.board] : pick(BOARDS, S.board);
  applyBoardImg($('board'), bdSel, G.flip);
  preloadLook();
  var an = G.anim;
  if (an) {
    G.anim = null;
    var dur = { off: 0, slow: 380, dyn: 200, fast: 90 }[S.anim] || 0;
    if (dur) {
      var fel = $('board').querySelector('[data-s="' + an.from + '"]'), tel = $('board').querySelector('[data-s="' + an.to + '"]');
      var pc = tel && tel.querySelector('.pc');
      if (fel && tel && pc) {
        var a = fel.getBoundingClientRect(), z = tel.getBoundingClientRect();
        tel.classList.add('anim');
        pc.style.transform = 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px)';
        pc.style.transition = 'none'; pc.getBoundingClientRect();
        pc.style.transition = 'transform ' + dur + 'ms cubic-bezier(.2,.7,.2,1)'; pc.style.transform = '';
        setTimeout(function () { if (tel.classList) tel.classList.remove('anim'); }, dur + 40);
      }
    }
  }
}
function renderMoves() {
  var html = '', i;
  for (i = 0; i < G.hist.length; i++) {
    if (i % 2 === 0) html += '<span class="mn">' + (i / 2 + 1) + '.</span>';
    html += '<span class="mv' + (i === G.hist.length - 1 ? ' cur' : '') + '">' + esc(G.hist[i].san) + '</span>';
  }
  var el = $('gMoves'); el.innerHTML = html; el.scrollLeft = el.scrollWidth; el.scrollTop = el.scrollHeight;
}
function renderStatus() {
  var el = $('gStatus'); el.className = 'status';
  if (G.over) { el.textContent = ''; return; }
  if (G.thinking) { el.textContent = (G.mode === 'online' ? 'Giliran ' + G.names[G.pos.turn] + '…' : G.names[G.pos.turn] + ' sedang berpikir…'); return; }
  if (inCheck(G.pos)) { el.textContent = 'Skak!'; el.className = 'status warn'; return; }
  if (G.mode === 'friend') el.textContent = 'Giliran ' + (G.pos.turn === 'w' ? 'Putih' : 'Hitam');
  else el.textContent = G.pos.turn === G.you ? 'Giliranmu' : '';
}
function renderGame() { renderBars(); renderBoard(); renderMoves(); renderClocks(); renderStatus(); }

var drag = null;
function clearSel() { if (G && (G.sel >= 0 || G.targets.length)) { G.sel = -1; G.targets = []; renderBoard(); } }
function sqAt(x, y) { var el = document.elementFromPoint(x, y); el = el && el.closest ? el.closest('#board .sq') : null; return el ? +el.dataset.s : -1; }
function vboard() { var b = G.pos.board.slice(); G.pre.forEach(function (m) { b[m.to] = b[m.from]; b[m.from] = ''; }); return b; }
function canAct() { return G && !G.over && !G.promo; }
function myPieceAt(s) {
  if (botTurn()) { if (S.premove === 'off') return false; var q = vboard()[s]; return !!q && isW(q) === (G.you === 'w'); }
  var p = G.pos.board[s]; return !!p && isW(p) === (G.pos.turn === 'w');
}
function setSel(s) {
  G.sel = s; G.targets = [];
  if (botTurn()) {
    var q = vboard()[s];
    if (q && isW(q) === (G.you === 'w')) {
      for (var i = 0; i < 64; i++) if (i !== s && (!vboard()[i] || isW(vboard()[i]) !== (G.you === 'w'))) G.targets.push(i);
    }
  } else G.legal.forEach(function (m) { if (m.from === s && G.targets.indexOf(m.to) < 0) G.targets.push(m.to); });
}
function actSquare(s) {
  if (G.pend) { G.pend = -1; renderBoard(); }
  if (botTurn()) {
    if (S.premove === 'off') return;
    if (G.sel < 0) { if (myPieceAt(s)) { setSel(s); renderBoard(); } return; }
    if (s === G.sel) { G.sel = -1; G.targets = []; renderBoard(); return; }
    if (myPieceAt(s)) { setSel(s); renderBoard(); return; }
    if (S.premove === 'one') G.pre = [];
    G.pre.push({ from: G.sel, to: s }); G.sel = -1; G.targets = []; renderBoard();
    toast('Langkah antisipasi disimpan.'); return;
  }
  if (G.sel < 0) { if (myPieceAt(s)) { setSel(s); renderBoard(); } return; }
  if (s === G.sel) { G.sel = -1; G.targets = []; renderBoard(); return; }
  var ms = G.legal.filter(function (m) { return m.from === G.sel && m.to === s; });
  if (!ms.length) {
    if (myPieceAt(s)) { setSel(s); renderBoard(); }
    else {
      playSfx('illegal');
      G.sel = -1; G.targets = []; renderBoard();
    }
    return;
  }
  if (ms.length > 1) {
    if (S.autoQueen) {
      var q = ms.filter(function (m) { return m.promo === 'q'; })[0] || ms[0];
      if (S.confirm) askConfirm(q); else applyMove(q);
    } else askPromo(ms);
  } else if (S.confirm) askConfirm(ms[0]); else applyMove(ms[0]);
}
function askConfirm(m) {
  G.pend = m; G.sel = -1; G.targets = []; renderBoard();
  openSheet('<h3>Konfirmasi langkah</h3><p class="sub">' + esc(toSAN(G.pos, m, G.legal)) + '</p><div class="btns"><div class="row2"><button class="btn ghost" data-a="no">Batal</button><button class="btn" data-a="ok">Kirim</button></div></div>', {
    onClose: function () { if (G && G.pend) { G.pend = -1; renderBoard(); } },
    bind: function (root) {
      root.querySelector('[data-a="no"]').onclick = closeSheet;
      root.querySelector('[data-a="ok"]').onclick = function () { G.pend = -1; closeSheet(); applyMove(m); };
    }
  });
}
function runPremove() {
  if (!G || G.over || botTurn() || !G.pre.length) return;
  var pm = G.pre.shift();
  var ms = G.legal.filter(function (m) { return m.from === pm.from && m.to === pm.to; });
  if (!ms.length) { G.pre = []; toast('Langkah antisipasi dibatalkan.'); return; }
  var m = ms.length > 1 ? (ms.filter(function (x) { return x.promo === 'q'; })[0] || ms[0]) : ms[0];
  applyMove(m);
}
$('board').addEventListener('pointerdown', function (e) {
  if (e.button > 0 || !canAct()) return; // klik kanan dipakai untuk panah (arrows.js)
  var b = e.target.closest ? e.target.closest('.sq') : null; if (!b) return;
  var s = +b.dataset.s;
  if (G.sel >= 0 && G.sel !== s && !myPieceAt(s)) { actSquare(s); return; }
  if (!myPieceAt(s)) {
    if (G.sel >= 0) { playSfx('illegal'); clearSel(); }
    return;
  }
  var r = b.getBoundingClientRect();
  drag = { id: e.pointerId, from: s, x0: e.clientX, y0: e.clientY, size: r.width, moved: false, el: b };
  try { $('board').setPointerCapture(e.pointerId); } catch (er) {}
});
$('board').addEventListener('pointermove', function (e) {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) {
    drag.moved = true;
    var q = (botTurn() ? vboard() : G.pos.board)[drag.from];
    if (!q) { drag = null; return; }
    setSel(drag.from); renderBoard();
    var g = $('ghost'); g.innerHTML = pcSvg(q); g.className = 'pcs-' + S.pcs; g.style.width = g.style.height = drag.size + 'px'; g.hidden = false;
    var src = $('board').querySelector('[data-s="' + drag.from + '"]'); if (src) src.classList.add('lift');
  }
  if (drag.moved) { var g2 = $('ghost'); g2.style.left = (e.clientX - drag.size / 2) + 'px'; g2.style.top = (e.clientY - drag.size / 2) + 'px'; }
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  var d = drag; drag = null; $('ghost').hidden = true;
  var src = $('board').querySelector('[data-s="' + d.from + '"]'); if (src) src.classList.remove('lift');
  if (d.moved) {
    var to = sqAt(e.clientX, e.clientY);
    if (to >= 0 && to !== d.from) actSquare(to); else renderBoard();
  } else actSquare(d.from);
}
$('board').addEventListener('pointerup', endDrag);
$('board').addEventListener('pointercancel', endDrag);

function askPromo(ms) {
  G.promo = true;
  var col = G.pos.turn === 'w';
  var html = '<h3>Pilih promosi</h3><div class="promo">' + ['q', 'r', 'b', 'n'].map(function (p) {
    return '<button data-p="' + p + '" aria-label="' + ({ q: 'Menteri', r: 'Benteng', b: 'Gajah', n: 'Kuda' })[p] + '">' + pcSvg(col ? p.toUpperCase() : p) + '</button>';
  }).join('') + '</div>';
  openSheet(html, {
    lock: true,
    bind: function (root) {
      root.querySelectorAll('[data-p]').forEach(function (b) {
        b.onclick = function () {
          var ch = ms.filter(function (m) { return m.promo === b.dataset.p; })[0];
          G.promo = false; closeSheet(); applyMove(ch);
        };
      });
    }
  });
}

function applyMove(m, fromNet) {
  var san = toSAN(G.pos, m, G.legal), isSelf = (G.mode === 'friend') || (G.pos.turn === G.you);
  G.hist.push({ pos: G.pos, m: m, san: san, clocks: { w: G.clocks.w, b: G.clocks.b } });
  G.pos = makeMove(G.pos, m);
  G.keys.push(posKey(G.pos));
  G.legal = legalMoves(G.pos);
  G.sel = -1; G.targets = []; G.last = Date.now(); G.anim = { from: m.from, to: m.to };
  playMoveSound(m, san, isSelf);
  if (S.haptic) buzz(15);
  var st = gameStatus(G.pos, G.keys);
  renderGame();
  if (G.mode === 'online' && !fromNet) {
    VC.pvpMove(G.mid, uciOf(m), san).then(function (d) { if (d && d.w_ms != null) { G.clocks.w = d.w_ms; G.clocks.b = d.b_ms; G.last = Date.now(); renderClocks(); } })
      .catch(function (e) { toast(VC.errText(e)); });
  }
  if (st.over) { finishGame(st.result, st.reason); return; }
  if (botTurn()) scheduleBot(); else if (G.pre.length) setTimeout(runPremove, 140);
}

function scheduleBot() {
  G.thinking = true; renderStatus();
  var tk = ++G.token;
  if (G.lv.engine === 'sf') {
    var ucis = G.hist.map(function (h) { return uciOf(h.m); });
    sfBest(ucis, G.lv.ms || 1000, G.lv.sfElo).then(function (u) {
      if (!G || tk !== G.token || G.over) return;
      G.thinking = false;
      var mv = G.legal.filter(function (m) { return uciOf(m) === u; })[0];
      if (mv) applyMove(mv); else { toast('Langkah mesin tidak valid.'); renderStatus(); }
    }, function () {
      if (!G || tk !== G.token || G.over) return;
      G.thinking = false; toast('Stockfish tidak merespons. Coba lagi.'); renderStatus();
    });
    return;
  }
  G.timer = setTimeout(function () {
    if (!G || tk !== G.token || G.over) return;
    var m = pickBotMove(G.pos, G.lv);
    G.thinking = false;
    if (m) applyMove(m);
  }, 320 + Math.floor(Math.random() * 240));
}

setInterval(function () {
  if (!G || G.over || !G.tc || $('s-game').hidden) return;
  var now = Date.now(), dt = now - G.last; G.last = now;
  var turn = G.pos.turn;
  var left = Math.max(0, G.clocks[turn] - dt);
  G.clocks[turn] = left;
  var sec = left / 1000;
  if (sec <= 60 && !G.w60[turn]) {
    G.w60[turn] = true;
    if (S.tSound) playSfx('warn60');
    if (S.tHaptic) buzz(40);
  }
  if (sec <= 10 && !G.w10[turn]) {
    G.w10[turn] = true;
    if (S.tSound) playSfx('warn10');
    if (S.tHaptic) buzz(60);
  }
  renderClocks();
  if (left <= 0) {
    if (G.mode === 'online') { if (!G.toSent) { G.toSent = true; VC.pvpAct(G.mid, 'timeout').catch(function () { G.toSent = false; }); } return; }
    finishGame(turn === 'w' ? 'b' : 'w', 'waktu');
  }
}, 100);

$('acUndo').onclick = function () {
  if (!G || G.over || G.mode === 'rated' || G.mode === 'online') return;
  if (!G.hist.length) { toast('Belum ada langkah untuk dibatalkan.'); return; }
  if (G.timer) clearTimeout(G.timer);
  G.token++; G.thinking = false; sfAbort();
  var steps = (G.mode === 'bot' && G.pos.turn === G.you && G.hist.length >= 2) ? 2 : 1;
  var h;
  for (var i = 0; i < steps; i++) {
    h = G.hist.pop(); G.keys.pop(); G.pos = h.pos; G.clocks = h.clocks;
  }
  G.legal = legalMoves(G.pos); G.sel = -1; G.targets = []; G.last = Date.now(); G.pre = [];
  if (G.mode === 'bot') G.helps++;
  renderGame();
  if (botTurn()) scheduleBot();
};
$('acDraw').onclick = function () {
  if (!G || G.over) return;
  if (G.mode === 'online') {
    if (G.hist.length < 4) { toast('Terlalu awal untuk menawarkan remis.'); return; }
    confirmSheet('Tawarkan remis?', 'Lawan harus menyetujuinya.', 'Kirim', function () {
      VC.pvpAct(G.mid, 'draw_offer').then(function () { toast('Tawaran remis dikirim.'); }).catch(function (e) { toast(VC.errText(e)); });
    });
    return;
  }
  if (G.mode === 'friend') { confirmSheet('Sepakat remis?', 'Permainan berakhir seri.', 'Ya, remis', function () { finishGame('d', 'sepakat'); }); return; }
  if (G.hist.length < 4) { toast('Terlalu awal untuk menawarkan remis.'); return; }
  var sc = evalPos(G.pos) * (G.pos.turn === G.you ? -1 : 1);
  if (sc < 80) finishGame('d', 'sepakat');
  else toast(G.names[G.you === 'w' ? 'b' : 'w'] + ' menolak remis.');
};
$('acResign').onclick = function () {
  if (!G || G.over) return;
  if (G.mode === 'online') { confirmSheet('Menyerah?', 'Kamu akan kalah dan ratingmu disesuaikan.', 'Menyerah', function () { VC.pvpAct(G.mid, 'resign').catch(function (e) { toast(VC.errText(e)); }); }); return; }
  var w = G.mode === 'friend' ? (G.pos.turn === 'w' ? 'b' : 'w') : (G.you === 'w' ? 'b' : 'w');
  confirmSheet('Menyerah?', 'Permainan akan berakhir dan kamu dinyatakan kalah.', 'Menyerah', function () { finishGame(w, 'menyerah'); });
};
$('gBack').onclick = function () {
  if (!G || G.over) { show('home'); return; }
  confirmSheet('Keluar dari permainan?', 'Permainan yang belum selesai akan dianggap berhenti dan tidak dihitung.', 'Keluar', function () {
    if (G.mode === 'online') { VC.pvpAct(G.mid, 'resign').catch(function () {}); VC.unwatch(G.mid); G = null; show('home'); return; }
    if (G.timer) clearTimeout(G.timer);
    G.token++; sfAbort(); G = null; show('home');
  });
};

function moveText() {
  var s = '', i;
  for (i = 0; i < G.hist.length; i++) {
    if (i % 2 === 0) s += (i / 2 + 1) + '. ';
    s += G.hist[i].san + ' ';
  }
  return s.trim() || '(belum ada langkah)';
}
function pgnText(res) {
  var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
  var tag = res === 'w' ? '1-0' : res === 'b' ? '0-1' : '1/2-1/2';
  return '[Event "ViChess ' + (G.mode === 'online' ? 'Online' : G.mode === 'rated' ? 'Cepat' : G.mode === 'bot' ? 'Latihan' : 'Teman') + '"]\n' +
    '[Date "' + d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + '"]\n' +
    '[White "' + G.names.w + '"]\n[Black "' + G.names.b + '"]\n' +
    '[Result "' + tag + '"]\n\n' + moveText() + ' ' + tag;
}
