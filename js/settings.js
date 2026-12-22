'use strict';
var SET_KEY = 'vichess.settings.v1';
var SDEF = { premove: 'multi', hideRating: false, confirm: false, autoQueen: false, tSound: true, tHaptic: true, showLegal: false, hlLast: true, anim: 'dyn', haptic: false, allow: 'all', board: 'green', pcs: 'std', bg: 'def', snd: 'off', cMin: null, cMax: null, oMin: null, oMax: null };
var S = (function () {
  var o = {}, r = {}, k;
  try { o = JSON.parse(lsGet(SET_KEY) || '{}') || {}; } catch (e) { o = {}; }
  for (k in SDEF) r[k] = (k in o) ? o[k] : SDEF[k];
  return r;
})();
function saveSet() {
  lsSet(SET_KEY, JSON.stringify(S));
  if (profile && profile.id && !guest && VC.ok()) {
    var nt = { board: S.board, pcs: S.pcs, bg: S.bg }, ot = profile.theme || {};
    if (ot.board === nt.board && ot.pcs === nt.pcs && ot.bg === nt.bg) return;
    profile.theme = nt;
    VC.updateProfile({ theme: nt }).catch(function (ex) { toast('Tema gagal disimpan: ' + VC.errText(ex)); });
  }
}
var AC = null;
function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

var NAVI = [
  ['home', 'Rumah', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
  ['puzzle', 'Teka-Teki', '<path d="M9 3h3v2a1.5 1.5 0 0 0 3 0V3h4v5h-2a1.5 1.5 0 0 0 0 3h2v5h-5v-2a1.5 1.5 0 0 0-3 0v2H5v-5h2a1.5 1.5 0 0 0 0-3H5V3z"/>'],
  ['learn', 'Belajar', '<path d="M12 4L1 9l11 5 9-4.1V15h2V9z"/><path d="M5 12.5v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4l-7 3.2z"/>'],
  ['watch', 'Tonton', '<path d="M5 4h4l1 6H4zM15 4h4l1 6h-6z"/><circle cx="7" cy="16" r="4"/><circle cx="17" cy="16" r="4"/><rect x="10" y="9" width="4" height="5"/>'],
  ['more', 'Selengkapnya', '<rect x="3" y="5" width="18" height="3" rx="1.5"/><rect x="3" y="10.5" width="18" height="3" rx="1.5"/><rect x="3" y="16" width="18" height="3" rx="1.5"/>']
];
function renderNav(id, active) {
  var box = $(id);
  box.innerHTML = '<nav class="nav" aria-label="Menu utama">' + NAVI.map(function (n) {
    return '<button' + (n[0] === active ? ' class="on"' : '') + ' data-nav="' + n[0] + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + n[2] + '</svg>' + n[1] + '</button>';
  }).join('') + '</nav>';
  box.querySelectorAll('[data-nav]').forEach(function (b) {
    b.onclick = function () {
      var n = b.dataset.nav;
      if (n === 'home' || n === 'more' || n === 'puzzle') { if (n !== active) show(n); } else soon();
    };
  });
}

function logout() {
  confirmSheet('Keluar?', guest ? 'Kamu akan kembali ke layar awal.' : 'Kamu akan keluar dari akun ini di perangkat ini.', 'Keluar', function () {
    VC.signOut(); profile = null; guest = false; resetSession(); show('welcome');
  });
}
function pickSheet(title, sub, opts, cur, onPick) {
  openSheet('<h3>' + esc(title) + '</h3>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') +
    '<div class="btns pick">' + opts.map(function (o, i) {
      return '<button class="opt c' + (o[0] === cur ? ' on' : '') + '" data-i="' + i + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>', {
    bind: function (root) {
      root.querySelectorAll('[data-i]').forEach(function (b) {
        b.onclick = function () { closeSheet(); onPick(opts[+b.dataset.i][0]); };
      });
    }
  });
}
function infoSheet(title, text) {
  openSheet('<h3>' + esc(title) + '</h3><p class="sub">' + esc(text) + '</p><div class="btns"><button class="btn" data-a="ok">Mengerti</button></div>',
    { bind: function (root) { root.querySelector('[data-a="ok"]').onclick = closeSheet; } });
}
var CHEV = '<svg class="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

var I = {
  cal: '<svg viewBox="0 0 40 40"><rect x="4" y="7" width="32" height="29" rx="4" fill="#81b64c"/><rect x="4" y="7" width="32" height="7" rx="3" fill="#5b8a2f"/><rect x="10" y="3" width="3" height="7" rx="1.5" fill="#e9e8e4"/><rect x="27" y="3" width="3" height="7" rx="1.5" fill="#e9e8e4"/><text x="20" y="31" text-anchor="middle" font-size="13" font-weight="900" fill="#fff" font-family="Nunito,sans-serif">2026</text></svg>',
  gem: '<svg viewBox="0 0 40 40"><path d="M10 8h20l7 9-17 20L3 17z" fill="#37b4ec"/><path d="M3 17h34L20 37z" fill="#1e8fd0"/><path d="M10 8l5 9h10l5-9" fill="#8fdcf8"/></svg>',
  bars: '<svg viewBox="0 0 40 40"><rect x="4" y="22" width="9" height="14" rx="1.5" fill="#1e8fd0"/><rect x="16" y="14" width="9" height="22" rx="1.5" fill="#1e8fd0"/><rect x="28" y="5" width="9" height="31" rx="1.5" fill="#1e8fd0"/></svg>',
  brush: '<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="4" fill="#e9e8e4"/><rect x="4" y="4" width="16" height="16" fill="#81b64c"/><rect x="20" y="20" width="16" height="16" fill="#d4d2cc"/><path d="M9 33l4-8 5 4z" fill="#8d5a3b"/><path d="M14 26L31 9l3 3-17 17z" fill="#37b4ec"/></svg>',
  star: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="5" fill="#f5c32c"/><path d="M20 8l3.6 8 8.4.8-6.4 5.6 1.9 8.3L20 26.2 12.5 30.7l1.9-8.3L8 16.8l8.4-.8z" fill="#fff3b0" stroke="#d99a10" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  people: '<svg viewBox="0 0 40 40"><circle cx="26" cy="12" r="6" fill="#e2b189"/><path d="M16 36c0-8 4-13 10-13s10 5 10 13z" fill="#8d8a84"/><circle cx="14" cy="15" r="6.5" fill="#5a3a26"/><path d="M3 38c0-9 5-14 11-14s11 5 11 14z" fill="#1e8fd0"/></svg>',
  mail: '<svg viewBox="0 0 40 40"><rect x="3" y="8" width="34" height="25" rx="3" fill="#d9e6f2"/><path d="M3 11l17 12 17-12" fill="none" stroke="#1e8fd0" stroke-width="3"/></svg>',
  gear: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="none" stroke="#b8b6b2" stroke-width="7" stroke-dasharray="5.2 4.4"/><circle cx="20" cy="20" r="11" fill="#b8b6b2"/><circle cx="20" cy="20" r="5.5" fill="#2f2c2a"/></svg>',
  help: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#81b64c"/><text x="20" y="28" text-anchor="middle" font-size="24" font-weight="900" fill="#fff" font-family="Nunito,sans-serif">?</text></svg>'
};
function renderMore() {
  var items = [
    ['Tinjauan Catur', I.cal, function () { toast('Tinjauan Catur datang di versi berikutnya.'); }],
    ['Keanggotaan', I.gem, function () { toast('Keanggotaan tidak diperlukan di ViChess beta.'); }],
    ['Profil', '<span class="av sm">' + avInner(profile) + '</span>', openProfile],
    ['Statistik', I.bars, openProfile],
    ['Corak', I.brush, function () { openCorak('more'); }],
    ['Penghargaan', I.star, function () { toast('Penghargaan datang di versi berikutnya.'); }],
    ['Teman-teman', I.people, function () { toast('Fitur teman datang di versi berikutnya.'); }],
    ['Pesan', I.mail, soon],
    ['Pengaturan', I.gear, function () { show('settings'); }],
    ['Dukungan', I.help, function () { toast('Dukungan: hubungi panitia proyek ViChess.'); }]
  ];
  $('moreList').innerHTML = '<h4 class="msec">Akun</h4>' + items.map(function (it, i) {
    return '<button class="mrow" data-i="' + i + '"><span class="mic">' + it[1] + '</span><span>' + it[0] + '</span></button>';
  }).join('');
  $('moreList').querySelectorAll('[data-i]').forEach(function (b) { b.onclick = items[+b.dataset.i][2]; });
}

var SI = {
  user: '<path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3.5 21c0-4.6 3.8-7.5 8.5-7.5s8.5 2.9 8.5 7.5z"/>',
  lock: '<path d="M6 10V8a6 6 0 0 1 12 0v2h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1zm2.5 0h7V8a3.5 3.5 0 0 0-7 0z"/>',
  bell: '<path d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5v4l-2 3.5h17l-2-3.5V9A6.5 6.5 0 0 0 12 2.5zM9.5 19a2.5 2.5 0 0 0 5 0z"/>',
  home: '<path d="M3 11l9-7.5 9 7.5v9.5a1 1 0 0 1-1 1h-5v-6.5H9V21.5H4a1 1 0 0 1-1-1z"/>',
  edit: '<path d="M5 3h8v2.4H5.4v13.2h13.2V11H21v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm13.3.4l2.3 2.3-8.5 8.5-3.2.9.9-3.2z"/>',
  board: '<path d="M3 3h18v18H3zm3 3v3h3V6zm6 0v3h3V6zm-3 3v3h3V9zm6 0v3h3V9zM6 12v3h3v-3zm6 0v3h3v-3zm-3 3v3h3v-3zm6 0v3h3v-3z" fill-rule="evenodd"/>',
  pawn: '<circle cx="12" cy="6.5" r="3.6"/><path d="M9.2 11.5h5.6l-.9 1.8c1.8 1.6 2.9 3.4 3.2 5.2H6.9c.3-1.8 1.4-3.6 3.2-5.2zM6 19.5h12V22H6z"/>',
  social: '<path d="M16 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM8.5 12a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM16 12.5c-3 0-6 1.6-6 4.5V20h12v-3c0-2.9-3-4.5-6-4.5zM8.5 13C5.5 13 2 14.3 2 17v3h6.5v-3c0-1.5.6-2.8 1.7-3.8A8 8 0 0 0 8.5 13z"/>',
  learn: '<path d="M12 4L1 9l11 5 9-4.1V15h2V9z"/><path d="M5 12.5v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4l-7 3.2z"/>',
  puzzle: '<path d="M9 3h3v2a1.5 1.5 0 0 0 3 0V3h4v5h-2a1.5 1.5 0 0 0 0 3h2v5h-5v-2a1.5 1.5 0 0 0-3 0v2H5v-5h2a1.5 1.5 0 0 0 0-3H5V3z"/>',
  scope: '<path d="M10.5 3a7.5 7.5 0 0 1 6 12l4.3 4.3-1.8 1.8-4.3-4.3A7.5 7.5 0 1 1 10.5 3zm0 2.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 2.2l2.2 3.8h-4.4z" fill-rule="evenodd"/>',
  bt: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-.9 4.3l4.4 3.7-2.4 2 2.4 2-4.4 3.7v-4.6l-2.6 2.2-1-1.2L10.6 12 7.5 9.1l1-1.2 2.6 2.2z" fill-rule="evenodd"/>',
  star: '<path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.1 5.5 22l1.7-7.4-5.7-5 7.5-.7z"/>',
  lang: '<path d="M3 4h9v2H9.5c-.5 2-1.5 3.8-2.8 5.3l2.1 1.8-1.1 1.5-2.2-1.9-2.4 2-1.1-1.5 2.4-2C3.6 8.2 3 7.2 3 7h2.3c.3.6.7 1.2 1 1.7 1-1.1 1.6-2.4 1.9-3.7H3zM16 9l5 12h-2.2l-1.1-2.9h-4.3L12.3 21H10zm0 3.3L14.2 17h3.6z"/>',
  out: '<path d="M4 3h8v2.5H6.5v13H12V21H4zm11.5 4l5 5-5 5-1.8-1.8 1.9-1.9H9.5v-2.6h6.1l-1.9-1.9z"/>'
};
function sIcon(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + SI[k] + '</svg>'; }
function renderSettings() {
  var items = [
    ['Profil', 'user', openProfile],
    ['Akun', 'lock', soon],
    ['Pemberitahuan', 'bell', soon],
    ['Rumah', 'home', soon],
    ['Corak', 'edit', function () { openCorak('settings'); }],
    ['Papan', 'board', soon],
    ['Bermain', 'pawn', function () { show('splay'); }],
    ['Sosial', 'social', soon],
    ['Pelatihan', 'learn', function () { openCoachScreen('settings'); }],
    ['Teka-Teki', 'puzzle', function () { show('puzzle'); }],
    ['Analisis', 'scope', soon],
    ['Papan Terhubung', 'bt', soon],
    ['Berikan nilai untuk Aplikasi ini', 'star', function () { toast('Terima kasih! Masukanmu sangat membantu.'); }],
    ['Pengaturan Privasi', 'lock', soon],
    ['Bahasa', 'lang', function () { toast('Saat ini ViChess tersedia dalam Bahasa Indonesia.'); }],
    ['Keluar', 'out', logout]
  ];
  $('stList').innerHTML = items.map(function (it, i) {
    return '<button class="srow" data-i="' + i + '">' + sIcon(it[1]) + '<span>' + it[0] + '</span></button>';
  }).join('') + '<div class="sver">ViChess beta v0.3</div>';
  $('stList').querySelectorAll('[data-i]').forEach(function (b) { b.onclick = items[+b.dataset.i][2]; });
}
$('stBack').onclick = function () { show('more'); };

var RNG = [[null, 'Tanpa batas (∞)'], [100, '100'], [200, '200'], [300, '300'], [400, '400'], [500, '500'], [600, '600'], [800, '800'], [1000, '1000']];
var ALLOW = [['all', 'Setiap Orang'], ['friends', 'Hanya Teman'], ['none', 'Tidak Ada']];
function rngTxt(k) { var v = S[k], lo = /Min$/.test(k); return v == null ? (lo ? '-∞' : '+∞') : (lo ? '-' : '+') + v; }
function labOf(list, v) { var r = list.filter(function (o) { return o[0] === v; })[0]; return r ? r[1] : ''; }
function renderSplay() {
  function rowR(label, key) {
    return '<div class="prow"><span class="pl">' + label + '</span><button class="ibtn" data-info="' + key + '" aria-label="Info">i</button>' +
      '<span class="rg"><button class="rv" data-r="' + key + 'Min">' + rngTxt(key + 'Min') + '</button><span>–</span><button class="rv" data-r="' + key + 'Max">' + rngTxt(key + 'Max') + '</button></span></div>';
  }
  $('spList').innerHTML =
    rowR('Rating tantangan masuk', 'c') + rowR('Tantangan Berating Terbuka', 'o') +
    '<button class="lrow" data-a="allow"><span class="lt">Izinkan Tantangan</span><span class="lv">' + labOf(ALLOW, S.allow) + '</span>' + CHEV + '</button>' +
    '<button class="lrow" data-a="live"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6v2h-2v1.1a8 8 0 1 1-2 0V4H9zm3 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-1 2h2v4h-2z" fill-rule="evenodd"/></svg><span class="lt">Permainan Langsung</span>' + CHEV + '</button>' +
    '<button class="lrow" data-a="daily"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.8-1.4 1.4zM15.6 17l1.4-1.4 2.8 2.8-1.4 1.4zM4.2 18.4L7 15.6 8.4 17l-2.8 2.8zM15.6 7L17 5.6l2.8 2.8-1.4 1.4z"/></svg><span class="lt">Permainan Harian</span>' + CHEV + '</button>';
  var L = $('spList');
  L.querySelectorAll('[data-r]').forEach(function (b) {
    b.onclick = function () {
      var k = b.dataset.r, lo = /Min$/.test(k);
      pickSheet(lo ? 'Selisih rating ke bawah' : 'Selisih rating ke atas', 'Batas rating lawan dibanding ratingmu.', RNG, S[k], function (v) { S[k] = v; saveSet(); renderSplay(); });
    };
  });
  L.querySelectorAll('[data-info]').forEach(function (b) {
    b.onclick = function () {
      if (b.dataset.info === 'c') infoSheet('Rating tantangan masuk', 'Hanya terima tantangan dari pemain yang ratingnya berada dalam rentang ini dibanding ratingmu.');
      else infoSheet('Tantangan Berating Terbuka', 'Rentang rating lawan yang boleh menerima tantangan terbukamu.');
    };
  });
  L.querySelector('[data-a="allow"]').onclick = function () {
    pickSheet('Izinkan Tantangan', 'Siapa yang boleh menantangmu.', ALLOW, S.allow, function (v) { S.allow = v; saveSet(); renderSplay(); });
  };
  L.querySelector('[data-a="live"]').onclick = function () { show('slive'); };
  L.querySelector('[data-a="daily"]').onclick = function () { toast('Permainan Harian datang di versi berikutnya.'); };
}
$('spBack').onclick = function () { show('settings'); };

var PRE = [['off', 'Tidak ada'], ['one', 'Satu'], ['multi', 'Banyak']];
var ANIM = [['off', 'Tidak ada'], ['slow', 'Lambat'], ['dyn', 'Dinamis'], ['fast', 'Cepat']];
var LIVE = [
  { k: 'premove', t: 'Langkah antisipasi', o: PRE, sub: 'Gerakkan bidak saat giliran lawan. Satu: hanya satu langkah. Banyak: beberapa langkah berurutan.' },
  { k: 'hideRating', t: 'Sembunyikan Rating Selama Bermain' },
  { k: 'confirm', t: 'Konfirmasikan Tiap Langkah' },
  { k: 'autoQueen', t: 'Promosi Menjadi Menteri secara Otomatis', d: 'Hemat waktu dengan menyetel promosi otomatis menjadi Menteri; kamu tak perlu lagi memilih perwira tiap kali promosi.' },
  { k: 'tSound', t: 'Peringatan Waktu dengan Suara' },
  { k: 'tHaptic', t: 'Umpan Balik Haptik Waktu' },
  { k: 'showLegal', t: 'Tunjukkan Langkah yang Sah' },
  { k: 'hlLast', t: 'Sorot Langkah Terakhir' },
  { k: 'anim', t: 'Animasi Buah Catur', o: ANIM, d: 'Mengendalikan kecepatan dan cara gerakan buah di papan', sub: 'Kecepatan gerak buah di papan.' },
  { k: 'haptic', t: 'Umpan Balik Haptik' }
];
function renderSlive() {
  $('slList').innerHTML = LIVE.map(function (it, i) {
    var right = it.o ? '<span class="lv">' + labOf(it.o, S[it.k]) + '</span>' + CHEV : '<span class="sw' + (S[it.k] ? ' on' : '') + '"></span>';
    return '<button class="lrow" data-i="' + i + '"' + (it.o ? '' : ' role="switch" aria-checked="' + (S[it.k] ? 'true' : 'false') + '"') + '><span class="lt">' + it.t + (it.d ? '<span class="ld">' + it.d + '</span>' : '') + '</span>' + right + '</button>';
  }).join('');
  $('slList').querySelectorAll('[data-i]').forEach(function (b) {
    b.onclick = function () {
      var it = LIVE[+b.dataset.i];
      if (it.o) pickSheet(it.t, it.sub, it.o, S[it.k], function (v) { S[it.k] = v; saveSet(); renderSlive(); });
      else { S[it.k] = !S[it.k]; saveSet(); renderSlive(); }
    };
  });
}
$('slBack').onclick = function () { show('splay'); };

