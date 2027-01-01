'use strict';
function renderHome() {
  $('hAvatar').innerHTML = avInner(profile);
  $('rEloVal').textContent = fmtElo(profile);
  $('heroCard').innerHTML = '<span class="av">' + avInner(profile) + '</span><span class="hi"><span class="hn">' + chip(profile) + esc(profile.name) + '</span><span class="hs">' +
    (guest ? 'Tamu · rating tidak disimpan' : profile.games + ' main · ' + profile.w + 'M ' + profile.d + 'S ' + profile.l + 'K') + '</span></span>' +
    '<span class="hr"><b>' + fmtElo(profile) + '</b><span>Elo Cepat</span></span>';
  try { renderHistory(); } catch (e) {
    console.error('renderHistory', e);
    var hb = $('histBox');
    if (hb) hb.innerHTML = '<div class="h-empty">Riwayat gagal dimuat.</div>';
  }
}
function chip(p) { return p && p.title ? '<span class="ttlchip t-' + esc(p.title) + '">' + esc(p.title) + '</span>' : ''; }
function soon() { toast('Segera hadir di versi berikutnya.'); }
$('friendsAll').onclick = function () { toast('Fitur teman datang di versi berikutnya.'); };
var pfFrom = 'home', pfView = null, pfNoLook = false;
function pfPush(n) { try { history.pushState(null, '', '/profile?u=' + encodeURIComponent(n)); } catch (e) {} }
function openUserProfile(name, push) {
  if (!VC.ok() || !profile) { toast('Masuk dulu untuk melihat profil.'); return; }
  if (name === profile.name) { openProfile(); return; }
  VC.getByName(name).then(function (p) {
    if (!p) { toast('Pemain "' + name + '" tidak ditemukan.'); return; }
    pfView = p; pfFrom = 'home';
    if (push) pfPush(p.name);
    renderProfile(); show('profile');
  }).catch(function (ex) { toast(VC.errText(ex)); });
}
function routeInit() {
  var u = new URLSearchParams(location.search).get('u');
  if (location.pathname === '/profile' && u) openUserProfile(u, false);
  else if (reviewSidFromPath()) openReviewBySid(reviewSidFromPath());
}
window.addEventListener('popstate', function () {
  if (!profile) return;
  if (location.pathname === '/profile' || reviewSidFromPath()) routeInit(); else { pfView = null; show('home'); }
});
function openProfile() {
  if (!$('s-more').hidden) pfFrom = 'more';
  else if (!$('s-settings').hidden) pfFrom = 'settings';
  else pfFrom = 'home';
  pfView = null; if (!guest) pfPush(profile.name);
  renderProfile(); show('profile');
}
function renderProfile() {
  var p = pfView || profile; if (!p) return; var own = !pfView;
  $('pfAv').innerHTML = avInner(p);
  var fn = ((p.first || '') + ' ' + (p.last || '')).trim();
  $('pfFull').textContent = fn; $('pfFull').hidden = !fn;
  var x = own ? (guest ? {} : pfxGet()) : { bio: p.bio, icon: p.icon, country: p.country }; var fl = (COUNTRIES.filter(function (c) { return c[0] === (x.country || 'ID'); })[0] || [])[2] || ''; $('pfName').innerHTML = chip(p) + esc(p.name) + ' ' + fl + ' ' + esc(x.icon || ''); $('pfEdit').hidden = guest || !own; renderPfBanner(p.theme, p.unlocks);
  $('pfSub').textContent = (own && guest) ? 'Tamu · rating tidak disimpan' : (x.bio || p.email);
  $('pfGames').textContent = p.games;
  $('pfWdl').textContent = p.w + '/' + p.d + '/' + p.l;
  $('pfElo').textContent = fmtElo(p);
  $('pfPic').hidden = guest || !own; $('pfOut').hidden = !own;
  $('pfOut').textContent = guest ? 'Kembali ke Awal' : 'Keluar';
  $('pfCount').textContent = own ? HIST.length : '-';
  if (!own && !guest && profile.isAdmin) { renderPlayerHistory(p); return; }
  var list = own ? HIST.slice(0, 10) : [], box = $('pfHist');
  if (!list.length) { box.innerHTML = '<div class="h-empty">Belum ada riwayat permainan.</div>'; return; }
  box.innerHTML = '<div class="hist-list">' + list.map(function (g) {
    var k = g.you === 'w' ? 'w' : 'b';
    var acc = g.review ? (g.review.acc[k] + '%') : '-';
    var badge = g.myRes === 'w' ? '+' : (g.myRes === 'l' ? '−' : '=');
    return '<button class="hrow" data-gid="' + esc(g.id) + '"><span class="hmode">' + modeIconHtml(g.mode) + '</span><span class="hav">' + oppAvHtml(g) + '</span>' +
      '<span class="hinfo"><div class="hname-row"><b>' + esc(g.oppName) + '</b><span>(' + esc(g.oppElo) + ')</span></div><div class="hsub">' + Math.ceil(g.moveCount / 2) + ' langkah · ' + esc(REASON[g.reason] || '') + '</div></span>' +
      '<span class="hbadge ' + g.myRes + '">' + badge + '</span><span class="hacc' + (g.review ? '' : ' un') + '">' + acc + '</span></button>';
  }).join('') + '</div>';
  box.querySelectorAll('[data-gid]').forEach(function (b) {
    b.onclick = function () {
      var g = HIST.filter(function (x) { return x.id === b.dataset.gid; })[0];
      if (g) openReview(g);
    };
  });
}
$('pfBack').onclick = function () { pfView = null; try { history.pushState(null, '', '/'); } catch (e) {} show(pfFrom); };
$('pfOut').onclick = function () { logout(); };
$('pfPic').onclick = function () { $('pfPicIn').click(); };
$('pfPicIn').onchange = function () {
  var f = this.files && this.files[0]; if (!f) return;
  VC.uploadAvatar(f).then(function (url) {
    profile.avatar = url; toast('Foto profil diperbarui.'); renderProfile();
  }).catch(function (ex) { toast(VC.errText(ex)); });
  this.value = '';
};
var PFX_ICONS = ['🙂', '😀', '😎', '🤓', '🧐', '🦁', '🐯', '🦊', '🐼', '🐸', '🐵', '👑', '🔥', '⭐', '♟️', '🚀'];
var COUNTRIES = [['ID', 'Indonesia', '🇮🇩'], ['MY', 'Malaysia', '🇲🇾'], ['SG', 'Singapura', '🇸🇬'], ['US', 'Amerika Serikat', '🇺🇸'], ['GB', 'Inggris', '🇬🇧'], ['IN', 'India', '🇮🇳'], ['JP', 'Jepang', '🇯🇵'], ['NO', 'Norwegia', '🇳🇴'], ['RU', 'Rusia', '🇷🇺'], ['DE', 'Jerman', '🇩🇪']];
function pfxGet() { return { bio: profile.bio, icon: profile.icon, first: profile.first, last: profile.last, country: profile.country, loc: profile.loc }; }
function pfxSet(o) {
  var old = pfxGet();
  var changed = ['bio', 'icon', 'first', 'last', 'country', 'loc'].some(function (k) { return (old[k] || '') !== (o[k] || ''); });
  profile.bio = o.bio; profile.icon = o.icon; profile.first = o.first; profile.last = o.last; profile.country = o.country; profile.loc = o.loc;
  if (!changed || guest || !VC.ok()) return Promise.resolve();
  return VC.updateProfile({ bio: o.bio || null, icon: o.icon || null, first_name: o.first || null, last_name: o.last || null, country: o.country || 'ID', location: o.loc || null });
}
var pfxCur = {};
function renderPfBanner(th, unl) {
  var oldP = S.pcs, oldB = S.board;
  th = th || {};
  var tb = th.board || 'green', tp = th.pcs || 'std', tbd = pick(BOARDS, tb);
  if (tbd[5] && !(unl && unl.indexOf(tbd[5]) >= 0)) tb = 'green';
  if (tp === 'frost' && !(unl && unl.indexOf('frosty') >= 0)) tp = 'std';
  S.board = tb; S.pcs = tp;
  pfNoLook = true;
  try { renderPfBanner0(); } finally { pfNoLook = false; S.board = oldB; S.pcs = oldP; }
}
function renderPfBanner0() {
  applyLook();
  var bd = pick(BOARDS, S.board), el = $('pfBd'), rows = ['ppppp', 'rqkbn'], h = '', r, c, dk, st;
  el.className = 'pf-bd bd-' + bd[0] + ' pcs-' + S.pcs;
  el.style.setProperty('--sq-l', bd[2]); el.style.setProperty('--sq-d', bd[3]);
  for (r = 0; r < 2; r++) {
    for (c = 0; c < 5; c++) {
      dk = (r + c) & 1;
      st = bd[4] ? ' style="background-image:url(\'' + bd[4] + '\');background-position:' + ((c / 7) * 100) + '% ' + ((r / 7) * 100) + '%"' : '';
      h += '<div class="sq ' + (dk ? 'd' : 'l') + (bd[4] ? ' img-sq' : '') + '"' + st + '>' + pcSvg(rows[r].charAt(c)) + '</div>';
    }
  }
  el.innerHTML = h;
}
function renderEditProfile() {
  pfxCur = pfxGet();
  if (!pfxCur.country) pfxCur.country = 'ID';
  $('epCountry').innerHTML = COUNTRIES.map(function (c) { return '<option value="' + c[0] + '">' + c[2] + ' ' + c[1] + '</option>'; }).join('');
  $('epPhoto').innerHTML = avInner(profile);
  $('epIcon').textContent = pfxCur.icon || '🙂';
  $('epBio').value = pfxCur.bio || '';
  $('epUser').value = profile.name;
  $('epFirst').value = pfxCur.first || '';
  $('epLast').value = pfxCur.last || '';
  $('epCountry').value = pfxCur.country;
  $('epLoc').value = pfxCur.loc || '';
}
function saveEditProfile() {
  pfxCur.bio = $('epBio').value.trim();
  pfxCur.first = $('epFirst').value.trim();
  pfxCur.last = $('epLast').value.trim();
  pfxCur.country = $('epCountry').value;
  pfxCur.loc = $('epLoc').value.trim();
  var p1 = pfxSet(pfxCur);
  var nm = $('epUser').value.trim().slice(0, 18);
  var p2 = (nm && nm !== profile.name) ? VC.updateName(nm).then(function () { profile.name = nm; }) : Promise.resolve();
  return Promise.all([p1, p2]).then(function () { return true; }, function (ex) { toast(VC.errText(ex)); return false; });
}
$('pfEdit').onclick = function () { renderEditProfile(); show('editprof'); };
$('epBack').onclick = function () { renderProfile(); show('profile'); };
$('epSave').onclick = function () {
  var b = $('epSave'); b.disabled = true;
  saveEditProfile().then(function (ok) {
    b.disabled = false;
    if (!ok) return;
    toast('Profil disimpan.'); renderProfile(); show('profile');
  });
};
$('epPhotoRow').onclick = function () { $('epPicIn').click(); };
$('epPicIn').onchange = function () {
  var f = this.files && this.files[0]; if (!f) return;
  VC.uploadAvatar(f).then(function (url) { profile.avatar = url; $('epPhoto').innerHTML = avInner(profile); toast('Foto profil diperbarui.'); }).catch(function (ex) { toast(VC.errText(ex)); });
  this.value = '';
};
$('epIconRow').onclick = function () {
  pickSheet('Pilih Ikon', '', PFX_ICONS.map(function (e) { return [e, e]; }), pfxCur.icon || '🙂', function (v) { pfxCur.icon = v; $('epIcon').textContent = v; });
};
function openLeaderboard() {
  if (guest || !VC.ok()) { toast('Masuk dengan akun untuk melihat peringkat.'); return; }
  var close = function (root) { root.querySelector('[data-a="ok"]').onclick = closeSheet; };
  openSheet('<h3>Peringkat</h3><p class="sub">Memuat…</p><div class="btns"><button class="btn ghost" data-a="ok">Tutup</button></div>', { bind: close });
  VC.leaderboard(20).then(function (rows) {
    if ($('sheet').hidden) return;
    $('sheetBody').innerHTML = '<h3>Peringkat</h3><div class="lb">' + rows.map(function (r, i) {
      var pp = { name: r.name, avatar: r.avatar_url, title: r.title, elo: r.elo, games: r.games };
      return '<div class="lbr' + (profile && r.id === profile.id ? ' me' : '') + '"><span class="rk">' + (i + 1) + '</span><span class="av">' + avInner(pp) + '</span><span class="nm">' + chip(pp) + esc(r.name) + '</span><b>' + fmtElo(pp) + '</b></div>';
    }).join('') + '</div><div class="btns"><button class="btn ghost" data-a="ok">Tutup</button></div>';
    close($('sheetBody'));
    if (profile && profile.isAdmin) $('sheetBody').querySelectorAll('.lbr').forEach(function (el, i) { // admin: ketuk pemain untuk memeriksa partainya
      el.style.cursor = 'pointer';
      el.onclick = function () { closeSheet(); openUserProfile(rows[i].name, true); };
    });
  }, function (e) { toast(VC.errText(e)); closeSheet(); });
}
$('hAvatarBtn').onclick = openProfile;
$('heroCard').onclick = openProfile;
$('ratingAll').onclick = openLeaderboard;
$('btnPlay').onclick = function () { show('new'); };
