'use strict';
/* Tautan ulasan: /review/<sid>. Hanya pemilik partai dan admin yang bisa membuka (dijaga di
   server, lihat supabase/review_links.sql). Tamu hanya bisa membuka di perangkat sendiri. */
var pendingSid = ''; // tautan dibuka sebelum login

function reviewSidFromPath() {
  var m = /^\/review\/([A-Za-z0-9]{10,32})\/?$/.exec(location.pathname);
  return m ? m[1] : '';
}
function newSid() {
  var ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return [].map.call(crypto.getRandomValues(new Uint8Array(14)), function (n) { return ABC[n % ABC.length]; }).join('');
}

/* alamat mengikuti layar; dipanggil dari show() */
function syncReviewUrl(screen) {
  var on = location.pathname.indexOf('/review/') === 0;
  var g = (screen === 'review' || screen === 'revplay') ? curReviewGame : null;
  var want = g && g.sid ? '/review/' + g.sid : (on ? '/' : '');
  if (!want || want === location.pathname) return;
  try { history[on ? 'replaceState' : 'pushState'](null, '', want); } catch (e) {}
}

/* Partai pemain lain (dilihat admin) datang dari browser pemain itu, jadi tidak dipercaya:
   hanya bentuk yang dikenal yang lolos, dan hasil ulasan bawaannya dibuang supaya dihitung ulang di sini. */
function cleanShared(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.moves)) return null;
  function str(v, n) { return String(v == null ? '' : v).slice(0, n || 60); }
  function url(v) { return typeof v === 'string' && v.indexOf('https://') === 0 ? v : null; }
  function wld(v) { return v === 'w' || v === 'l' ? v : 'd'; }
  var sid = /^[A-Za-z0-9]{10,32}$/.test(d.sid) ? d.sid : '';
  var moves = d.moves.slice(0, 600).map(function (m) { return { uci: str(m && m.uci, 5), san: str(m && m.san, 10) }; });
  return {
    shared: true, sid: sid, id: 'shared:' + (sid || str(d.id)), ts: +d.ts || 0, mode: str(d.mode, 10), reason: str(d.reason, 20),
    you: d.you === 'b' ? 'b' : 'w', res: d.res === 'w' || d.res === 'b' ? d.res : 'd', myRes: wld(d.myRes),
    moves: moves, moveCount: moves.length,
    myName: str(d.myName), oppName: str(d.oppName), myElo: str(d.myElo, 8), oppElo: str(d.oppElo, 8),
    myAv: url(d.myAv), oppAv: url(d.oppAv), oppBotUrl: url(d.oppBotUrl), oppCoachUrl: url(d.oppCoachUrl),
    oppBotFile: d.oppBotFile ? str(d.oppBotFile) : null, review: null
  };
}

/* riwayat pemain lain di halaman profilnya, khusus admin */
function renderPlayerHistory(p) {
  var box = $('pfHist');
  box.innerHTML = '<div class="h-empty">Memuat riwayat…</div>';
  VC.adminHistory(p.id).then(function (rows) {
    if (pfView !== p) return;
    var list = (rows || []).map(cleanShared).filter(Boolean);
    $('pfCount').textContent = list.length;
    if (!list.length) { box.innerHTML = '<div class="h-empty">Belum ada riwayat permainan.</div>'; return; }
    box.innerHTML = '<div class="hist-list">' + list.map(function (g, i) {
      var date = g.ts ? new Date(g.ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' · ' : '';
      var badge = g.myRes === 'w' ? '+' : (g.myRes === 'l' ? '−' : '=');
      return '<button class="hrow" data-i="' + i + '"><span class="hmode">' + modeIconHtml(g.mode) + '</span><span class="hav">' + oppAvHtml(g) + '</span>' +
        '<span class="hinfo"><div class="hname-row"><b>' + esc(g.oppName) + '</b><span>(' + esc(g.oppElo) + ')</span></div><div class="hsub">' + date + Math.ceil(g.moveCount / 2) + ' langkah · ' + esc(REASON[g.reason] || '') + '</div></span>' +
        '<span class="hbadge ' + g.myRes + '">' + badge + '</span><span class="hacc un">-</span></button>';
    }).join('') + '</div>';
    box.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { openReview(list[+b.dataset.i]); }; });
  }).catch(function (e) {
    console.error('adminHistory', e);
    if (pfView === p) box.innerHTML = '<div class="h-empty">Riwayat gagal dimuat.</div>';
  });
}

function visibleScreen() { return SCREENS.filter(function (s) { return !$('s-' + s).hidden; })[0]; }

function openPendingReview() {
  var sid = pendingSid; pendingSid = '';
  if (sid) openReviewBySid(sid);
}
function openReviewBySid(sid) {
  var local = HIST.filter(function (g) { return g.sid === sid; })[0];
  if (local) { openReview(local); return; }
  var from = visibleScreen();
  function missing() {
    toast('Ulasan tidak ditemukan.');
    try { history.replaceState(null, '', '/'); } catch (e) {}
  }
  if (!VC.ok()) { missing(); return; }
  toast('Memuat ulasan…');
  var mine = profile && profile.id && !guest ? VC.histBySid(profile.id, sid) : Promise.resolve(null);
  mine.then(function (own) {
    return own || VC.reviewBySid(sid).then(cleanShared);
  }).then(function (g) {
    if (visibleScreen() !== from) return; // sudah pindah layar, jangan diganggu
    if (g) openReview(g); else missing();
  }).catch(function (e) { console.error('review', e); missing(); });
}
