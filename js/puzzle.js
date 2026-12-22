'use strict';
var PZ_KEY = 'vichess.puzzle.v2';
var PZ_LEVELS = 20;
var PZ_PARTS = [
  { id: 'kayu', name: 'Kayu', icon: '🪵', xp: 200, types: ['win', 'm1'], desc: 'Rebut bidak dan skakmat 1' },
  { id: 'batu', name: 'Batu', icon: '🪨', xp: 350, types: ['win', 'm2'], desc: 'Taktik dan skakmat 2' },
  { id: 'perak', name: 'Perak', icon: '🥈', xp: 500, types: ['m2', 'm3'], desc: 'Skakmat 2 sampai 3' },
  { id: 'emas', name: 'Emas', icon: '🥇', xp: 700, types: ['m3'], desc: 'Skakmat 3 langkah' },
  { id: 'berlian', name: 'Berlian', icon: '💎', xp: 900, types: ['m4', 'm3'], desc: 'Skakmat 3 sampai 4' }
];
var PZ_MAX = PZ_PARTS.length * PZ_LEVELS;
var pz = null, pzTab = -1;

/* akun masuk punya kunci sendiri; tamu memakai kunci dasar */
function pzUid() { return profile && !guest && profile.id ? profile.id : ''; }
function pzKey() { return pzUid() ? PZ_KEY + ':' + pzUid() : PZ_KEY; }
function pzLoad() {
  var d = null, uid = pzUid(), raw = lsGet(pzKey()), owner = lsGet('vichess.puzzle.owner');
  /* progres lama di perangkat ini diberikan ke akun pertama yang masuk */
  if (!raw && uid && (!owner || owner === uid)) { raw = lsGet(PZ_KEY); lsSet('vichess.puzzle.owner', uid); }
  try { d = JSON.parse(raw || 'null'); } catch (e) {}
  if (!d || !d.q) d = { xp: 0, streak: 0, best: 0, solved: 0, q: {}, cur: null };
  if (!d.moved && (!uid || lsGet('vichess.puzzle.owner') === uid)) pzMigrate(d);
  /* buang antrean Kayu lama yang isinya hanya skakmat 1 langkah */
  if (d.mix !== 2) {
    delete d.q[0];
    if (d.cur && d.cur.part === 0) d.cur = null;
    d.mix = 2;
    pzSave(d);
  }
  return d;
}
/* pindahkan progres v1 satu kali: 1 puzzle lama = XP satu puzzle Kayu, ambil yang tertinggi */
function pzMigrate(d) {
  var old = null;
  try { old = JSON.parse(lsGet('vichess.puzzle.v1') || 'null'); } catch (e) {}
  if (!old) return;
  var done = Array.isArray(old.done) ? old.done.length : Math.max(0, Math.floor(+old.done || 0));
  d.xp = Math.max(d.xp, done * PZ_PARTS[0].xp);
  d.solved = Math.max(d.solved, done);
  d.moved = 1;
  pzSave(d);
}
/* sisa XP dan perkiraan puzzle (tanpa bantuan/salah) untuk naik level */
function pzLeft(n, streak) {
  var left = n.need - n.have, sum = 0, k = 0;
  while (sum < left) { k++; sum += PZ_PARTS[n.part].xp + pzBonus(streak + k); }
  return 'Sisa ' + left.toLocaleString('id-ID') + ' XP · sekitar ' + k + ' puzzle lagi';
}
function pzSave(d) {
  lsSet(pzKey(), JSON.stringify(d));
  if (pzUid() && VC.ok()) VC.puzzleSave(pzUid(), d).catch(function (e) { console.warn('puzzle save', e); });
}
/* ambil progres akun dari Supabase; XP tertinggi yang dipakai */
function pzSync() {
  var uid = pzUid();
  if (!uid || !VC.ok()) return;
  VC.puzzleLoad(uid).then(function (cloud) {
    if (uid !== pzUid()) return;
    var d = pzLoad();
    if (cloud && cloud.q && cloud.xp > d.xp) {
      lsSet(pzKey(), JSON.stringify(cloud));
      if (!$('s-puzzle').hidden) renderPuzzleMap();
    } else pzSave(d);
  }).catch(function (e) { console.warn('puzzle sync', e); });
}
function pzNeed(level) { return 2000 + (level - 1) * 100; }
function pzBonus(streak) { return Math.min(500, Math.floor(streak / 10) * 100); }
function pzInfo(xp) {
  var level = 1;
  while (level <= PZ_MAX && xp >= pzNeed(level)) { xp -= pzNeed(level); level++; }
  if (level > PZ_MAX) return { level: PZ_MAX, part: PZ_PARTS.length - 1, have: pzNeed(PZ_MAX), need: pzNeed(PZ_MAX), max: true };
  return { level: level, part: Math.floor((level - 1) / PZ_LEVELS), have: xp, need: pzNeed(level), max: false };
}

/* cermin kiri-kanan (bit 1) dan tukar warna (bit 2) */
function pzVariant(q, v) {
  var p = q.f.split(' '), rows = p[0].split('/');
  if (p[2] !== '-') v &= 2;
  function sq(a) {
    var file = a.charAt(0), rank = +a.charAt(1);
    if (v & 1) file = FILES[7 - FILES.indexOf(file)];
    if (v & 2) rank = 9 - rank;
    return file + rank;
  }
  function mv(u) { return sq(u.substr(0, 2)) + sq(u.substr(2, 2)) + u.substr(4); }
  function swap(t) { return t.replace(/[a-z]/gi, function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); }); }
  if (v & 1) rows = rows.map(function (r) { return r.split('').reverse().join(''); });
  if (v & 2) {
    rows = rows.reverse().map(swap);
    p[1] = p[1] === 'w' ? 'b' : 'w';
    if (p[2] !== '-') p[2] = swap(p[2]);
  }
  p[0] = rows.join('/');
  if (p[3] !== '-') p[3] = sq(p[3]);
  return { t: q.t, f: p.join(' '), l: q.l.map(mv), s: q.s.map(mv) };
}

function pzCurrent(d) {
  var part = pzInfo(d.xp).part;
  if (d.cur && d.cur.part === part && PUZZLES[d.cur.i]) return d.cur;
  var list = d.q[part];
  if (!list || !list.length) {
    var types = PZ_PARTS[part].types, round = [], v, i, j, t;
    list = [];
    for (v = 0; v < 4; v++) {
      round = [];
      PUZZLES.forEach(function (q, k) { if (types.indexOf(q.t) >= 0 && (!(v & 1) || q.f.split(' ')[2] === '-')) round.push([k, v]); });
      for (i = round.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = round[i]; round[i] = round[j]; round[j] = t; }
      list = list.concat(round);
    }
    if (part === 0) list = pzMix(list);
    d.q[part] = list;
  }
  var next = list.shift();
  d.cur = { part: part, i: next[0], v: next[1] };
  pzSave(d);
  return d.cur;
}

/* bagian Kayu: dua soal rebut bidak, lalu satu skakmat 1 langkah */
function pzMix(list) {
  var win = [], mate = [], out = [];
  list.forEach(function (e) { (PUZZLES[e[0]].t === 'win' ? win : mate).push(e); });
  while (win.length || mate.length) out = out.concat(win.splice(0, 2), mate.splice(0, 1));
  return out;
}

/* bidak paling berharga yang direbut pemain di sepanjang solusi */
function pzPrize(q, pos) {
  var rank = 'pnbrq', best = -1;
  q.s.forEach(function (u, i) {
    var m = legalMoves(pos).filter(function (x) { return pzUci(x) === u; })[0], p = pos.board[m.to];
    if (i % 2 === 0 && p) best = Math.max(best, rank.indexOf(p.toLowerCase()));
    pos = makeMove(pos, m);
  });
  return rank.charAt(best);
}

function pzWinText(prize) {
  if (prize === 'q') return 'Upss, aku blunder ratuku di situ. Kamu bisa menemukan cara mendapatkannya?';
  var name = { r: 'benteng', b: 'gajah', n: 'kuda', p: 'pion' }[prize];
  return name ? 'Dapatkan ' + name + ' untuk menyelesaikan teka-teki.' : 'Aku baru saja blunder. Bisa menangkan material?';
}

function pzStats(d) {
  var n = pzInfo(d.xp), part = PZ_PARTS[n.part], w = Math.min(100, n.have / n.need * 100) + '%';
  $('pzLevel').textContent = $('svLevel').textContent = n.level;
  $('pzStreak').textContent = $('svStreak').textContent = d.streak;
  $('pzXp').textContent = d.xp.toLocaleString('id-ID');
  $('pzScore').textContent = $('svScore').textContent = n.max ? 'Level maksimal!' : n.have.toLocaleString('id-ID') + ' / ' + n.need.toLocaleString('id-ID') + ' XP';
  if (!n.max) $('pzScore').textContent = $('svScore').textContent += '\n' + pzLeft(n, d.streak);
  $('pzScore').style.whiteSpace = $('svScore').style.whiteSpace = 'pre-line';
  $('pzNext').textContent = $('svNext').textContent = Math.min(PZ_MAX, n.level + 1);
  $('pzBar').style.width = $('svBar').style.width = w;
  $('svReward').textContent = '+' + (part.xp + pzBonus(d.streak + 1)) + ' XP';
}

function renderPuzzleMap() {
  var d = pzLoad(), n = pzInfo(d.xp), tab = pzTab < 0 ? n.part : pzTab, part = PZ_PARTS[tab];
  var shift = [0, 1, 2, 1, 0, -1, -2, -1], h = '', i, lv, state;
  $('pzTabs').innerHTML = PZ_PARTS.map(function (p, k) {
    return '<button class="pz-tab m-' + p.id + (k === tab ? ' on' : '') + (k > n.part ? ' locked' : '') + '" data-tab="' + k + '"><span>' + (k > n.part ? '🔒' : p.icon) + '</span>' + p.name + '</button>';
  }).join('');
  for (i = PZ_LEVELS - 1; i >= 0; i--) {
    lv = tab * PZ_LEVELS + i + 1;
    state = lv < n.level || (n.max && lv === PZ_MAX) ? 'done' : lv === n.level ? 'now' : 'lock';
    h += '<div class="pz-step" style="--x:' + shift[i % 8] + '">' + (state === 'now' ? '<span class="pz-tip">MULAI</span>' : '') +
      '<button class="pz-node m-' + part.id + ' ' + state + '" data-n="' + state + '" data-lv="' + lv + '" style="--p:' + (n.have / n.need * 100) + '%" aria-label="Level ' + lv + '"><i>' +
      (state === 'done' ? '★' : (i + 1) % 5 === 0 ? '🏆' : lv) + '</i></button></div>';
  }
  $('pzPath').innerHTML = '<div class="pz-banner m-' + part.id + '"><small>Bagian ' + (tab + 1) + ' dari ' + PZ_PARTS.length + '</small><b>' + part.icon + ' ' + part.name + '</b><span>' + part.desc + ' · ' + part.xp + ' XP per puzzle</span></div>' + h;
  $('s-puzzle').dataset.part = part.id;
  pzStats(d);
  var now = $('pzPath').querySelector('.now');
  $('pzScroll').scrollTop = now ? now.parentNode.offsetTop - $('pzScroll').clientHeight / 2 : 0;
}

function pzStart() {
  var d = pzLoad(), c = pzCurrent(d), q = pzVariant(PUZZLES[c.i], c.v);
  var pos = fromFEN(q.f);
  pz = { q: q, side: pos.turn, plies: [{ pos: pos, from: uciSquare(q.l[0], 0), to: uciSquare(q.l[0], 2) }], view: 0, step: 0, sel: -1, state: 'play', wrong: null, mistake: false, hint: -1, gain: '', token: (pz ? pz.token : 0) + 1 };
  if (q.t === 'win') pz.goal = pzWinText(pzPrize(q, pos));
  show('solve');
  pzStats(d);
  pzRender();
}

function pzFail() {
  pz.mistake = true;
  var d = pzLoad();
  d.streak = 0;
  pzSave(d);
  pzStats(d);
}

function uciSquare(u, o) { return (u.charCodeAt(o) - 97) + (8 - +u.charAt(o + 1)) * 8; }
function pzUci(m) { return sqn(m.from) + sqn(m.to) + (m.promo || ''); }
function pzLast() { return pz.plies[pz.plies.length - 1].pos; }

function pzPush(m) {
  var pos = pzLast(), san = toSAN(pos, m, legalMoves(pos));
  pz.plies.push({ pos: makeMove(pos, m), from: m.from, to: m.to });
  pz.view = pz.plies.length - 1;
  playMoveSound(m, san, pos.turn === pz.side);
}

function pzSay() {
  var t = pz.q.t, head, text;
  if (pz.state === 'wrong') { head = 'Salah'; text = 'Bukan itu jalannya, tapi kamu bisa coba lagi!'; }
  else if (pz.state === 'done') { head = 'Benar!'; text = pz.gain; }
  else if (pz.state === 'shown') { head = 'Solusi'; text = 'Ini jawabannya. Pakai tombol Mundur dan Maju untuk melihat ulang.'; }
  else {
    head = (pz.side === 'w' ? 'Putih' : 'Hitam') + ' Melangkah';
    text = pz.step ? 'Bagus! Lanjutkan.' : t === 'm1' ? 'Skakmat dalam satu langkah. Bisa temukan?' : t === 'win' ? pz.goal : 'Skakmat dalam ' + t.charAt(1) + ' langkah. Setiap langkahmu harus skak!';
  }
  var icon = pz.state === 'wrong' ? '<i class="pz-ic no">✕</i>' : pz.state === 'done' ? '<i class="pz-ic ok">✓</i>' : '<i class="pz-ic ' + pz.side + '"></i>';
  $('svSay').innerHTML = '<b>' + icon + head + '</b><p>' + text + '</p>';
}

function pzRender() {
  var shown = pz.plies[pz.view], pos = shown.pos, wrong = pz.state === 'wrong' ? pz.wrong : null;
  if (wrong) pos = makeMove(pzLast(), wrong);
  var flip = pz.side === 'b', targets = [], h = '', r, f, x, y, s, cls, p;
  if (pz.sel >= 0) legalMoves(pos).forEach(function (m) { if (m.from === pz.sel) targets.push(m.to); });
  for (r = 0; r < 8; r++) {
    for (f = 0; f < 8; f++) {
      x = flip ? 7 - f : f; y = flip ? 7 - r : r; s = y * 8 + x; p = pos.board[s];
      cls = 'sq ' + (((x + y) & 1) ? 'd' : 'l');
      if (wrong) { if (s === wrong.from || s === wrong.to) cls += ' pm'; }
      else if (s === shown.from || s === shown.to) cls += ' lm';
      if (s === pz.sel) cls += ' sel';
      if (s === pz.hint) cls += ' pend';
      if (targets.indexOf(s) >= 0) cls += ' t' + (p ? ' hp' : '');
      h += '<button class="' + cls + (wrong && s === wrong.to ? ' hasb' : '') + '" data-s="' + s + '" aria-label="' + sqn(s) + '">' +
        (f === 0 ? '<span class="co r">' + (8 - y) + '</span>' : '') + (r === 7 ? '<span class="co f">' + FILES[x] + '</span>' : '') +
        (p ? pcSvg(p) : '') + (wrong && s === wrong.to ? '<span class="pz-x' + (f === 7 ? ' lf' : '') + (r === 0 ? ' tp' : '') + '">✕</span>' : '') + '</button>';
    }
  }
  var el = $('svBoard'), bd = pick(BOARDS, S.board);
  el.className = 'board bd-' + bd[0] + ' pcs-' + S.pcs;
  el.style.setProperty('--sq-l', bd[2]); el.style.setProperty('--sq-d', bd[3]);
  el.innerHTML = h;
  applyBoardImg(el, bd, flip);
  pzSay();
  $('svPlay').hidden = pz.state !== 'play' && pz.state !== 'shown';
  $('svWrong').hidden = pz.state !== 'wrong';
  $('svDone').hidden = pz.state !== 'done';
  $('svHint').disabled = pz.state !== 'play';
  $('svBack').disabled = pz.view === 0;
  $('svFwd').disabled = pz.view === pz.plies.length - 1;
  $('svSkip').hidden = pz.state !== 'shown';
}

function pzSolved() {
  var d = pzLoad(), before = pzInfo(d.xp), base = PZ_PARTS[before.part].xp, bonus = 0;
  if (pz.mistake) { base = Math.round(base / 4); d.streak = 0; }
  else { d.streak++; bonus = pzBonus(d.streak); d.best = Math.max(d.best, d.streak); }
  d.xp += base + bonus;
  d.solved++;
  d.cur = null;
  pzSave(d);
  var after = pzInfo(d.xp);
  pz.state = 'done';
  pz.gain = '+' + (base + bonus) + ' XP' + (bonus ? ' (bonus streak ' + bonus + ')' : '');
  pzStats(d);
  pzRender();
  if (after.level > before.level) pzLevelUp(after, after.part > before.part);
  else playSfx('promote');
}

function pzLevelUp(n, newPart) {
  var part = PZ_PARTS[n.part], i, c = '';
  for (i = 0; i < 24; i++) c += '<i style="left:' + (i * 4.2) + '%;animation-delay:' + (i % 7) * .12 + 's;background:hsl(' + i * 47 + ' 85% 60%)"></i>';
  playSfx('game_end');
  openSheet('<div class="pz-conf">' + c + '</div><h3>' + (newPart ? 'Bagian ' + part.name + ' terbuka!' : 'Naik Level!') + '</h3><div class="pz-medal m-' + part.id + '">' + n.level + '</div>' +
    '<p class="sub">Level berikutnya butuh ' + n.need.toLocaleString('id-ID') + ' XP.</p><div class="btns"><button class="btn" data-a="ok">Lanjut</button></div>',
    { bind: function (r) { r.querySelector('[data-a="ok"]').onclick = closeSheet; } });
}

function pzTry(m) {
  var want = pz.q.s[pz.step], after = makeMove(pzLast(), m);
  var mate = inCheck(after) && !legalMoves(after).length;
  pz.sel = -1; pz.hint = -1;
  if (!mate && pzUci(m) !== want) { pz.state = 'wrong'; pz.wrong = m; pz.mistake = true; playSfx('illegal'); pzFail(); pzRender(); return; }
  pzPush(m);
  pz.step++;
  if (mate || pz.step >= pz.q.s.length) { pzSolved(); return; }
  pz.state = 'wait';
  pzRender();
  var tk = pz.token;
  setTimeout(function () {
    if (!pz || pz.token !== tk) return;
    pzReply();
    pz.state = 'play';
    pzRender();
  }, 550);
}

function pzReply() {
  var u = pz.q.s[pz.step++];
  pzPush(legalMoves(pzLast()).filter(function (m) { return pzUci(m) === u; })[0]);
}

function pzSolution() {
  pz.state = 'shown'; pz.wrong = null; pz.sel = -1; pzFail();
  var start = pz.plies.length - 1;
  while (pz.step < pz.q.s.length) pzReply();
  pz.view = start + 1;
  pzRender();
}

$('svBoard').onclick = function (e) {
  var b = e.target.closest('.sq');
  if (!b || pz.state !== 'play' || pz.view !== pz.plies.length - 1) return;
  var s = +b.dataset.s, pos = pzLast(), p = pos.board[s];
  var ms = legalMoves(pos).filter(function (m) { return m.from === pz.sel && m.to === s; });
  if (ms.length) {
    var want = ms.filter(function (m) { return pzUci(m) === pz.q.s[pz.step]; })[0];
    pzTry(want || ms[0]);
    return;
  }
  pz.sel = p && (isW(p) ? 'w' : 'b') === pz.side && pz.sel !== s ? s : -1;
  pzRender();
};
$('svHint').onclick = function () { pz.view = pz.plies.length - 1; pz.hint = uciSquare(pz.q.s[pz.step], 0); pzFail(); pzRender(); };
$('svBack').onclick = function () { if (pz.view > 0) { pz.view--; pz.sel = -1; pzRender(); } };
$('svFwd').onclick = function () { if (pz.view < pz.plies.length - 1) { pz.view++; pzRender(); } };
$('svRetry').onclick = function () { pz.state = 'play'; pz.wrong = null; pzRender(); };
$('svSolution').onclick = pzSolution;
function pzSkip() {
  var d = pzLoad();
  d.cur = null;
  d.streak = 0;
  pzSave(d);
  pzStart();
}
$('svNextBtn').onclick = pzSkip;
$('svSkip').onclick = pzSkip;
$('svContinue').onclick = function () { pz = null; show('puzzle'); };
$('svClose').onclick = function () { if (pz) pz.token++; show('puzzle'); };
$('pzSolve').onclick = function () { pzTab = -1; pzStart(); };
$('pzBack').onclick = function () { show('home'); };
$('pzPath').onclick = function (e) {
  var b = e.target.closest('.pz-node');
  if (!b) return;
  if (b.dataset.n === 'now') pzStart();
  else toast(b.dataset.n === 'done' ? 'Level ' + b.dataset.lv + ' sudah selesai.' : 'Selesaikan level sebelumnya dulu.');
};
$('pzTabs').onclick = function (e) {
  var b = e.target.closest('[data-tab]');
  if (b) { pzTab = +b.dataset.tab; renderPuzzleMap(); }
};
