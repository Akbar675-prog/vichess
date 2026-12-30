'use strict';
var CATS = [
  { id: 'bots_special', name: 'Bot Spesial' },
  { id: 'pemula', name: 'Pemula' },
  { id: 'menengah', name: 'Menengah' },
  { id: 'lanjutan', name: 'Lanjutan' },
  { id: 'kreator', name: 'Kreator' },
  { id: 'master', name: 'Pemain papan atas' },
  { id: 'mesin', name: 'Mesin' }
];
function B(id, name, elo, cat, say, depth, noise, rand, q, av) {
  return { id: id, name: name, elo: elo, cat: cat, flag: '🇮🇩', say: say, depth: depth, noise: noise, rand: rand, q: q, av: av };
}
function ext(b, p) { for (var k in p) b[k] = p[k]; return b; }
var BOTS = [
  {
    id: 'prabowo_s',
    name: 'Prabowo S.',
    elo: 875,
    cat: 'pemula',
    flag: '🇮🇩',
    say: 'HEYYYY ANTEK-ANTEK ASINGG!!',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Prabowo.png',
    depth: 2,
    noise: 75,
    rand: 0.08,
    q: 0,
    av: {}
  },
  {
    id: 'mikhail_tal',
    name: 'Mikhail Tal',
    elo: 2705,
    cat: 'master',
    flag: '🇱🇻',
    say: 'There are two types of sacrifices: correct ones, and mine.',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Mikhail.png',
    style: 'tal_sacrifice',
    depth: 3,
    noise: 8,
    rand: 0,
    q: 4,
    av: {}
  },
  {
    id: 'garry_kasparov',
    name: 'Garry Kasparov',
    elo: 2851,
    cat: 'master',
    flag: '🇷🇺',
    say: 'To become good at anything you have to know how to apply basic principles. To become great at it, you have to know when to violate those principles.',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Garry.png',
    depth: 3,
    noise: 0,
    rand: 0,
    q: 4,
    av: {}
  },
  {
    id: 'gotham_chess',
    name: 'Gotham Chess',
    elo: 2500,
    cat: 'kreator',
    flag: '🇺🇸',
    say: "I'm just a chill guy who can improve your chess game. Pick me!",
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Levy.png',
    depth: 3,
    noise: 5,
    rand: 0,
    q: 4,
    av: {}
  },
  {
    id: 'mr_h',
    name: 'Mr. H',
    elo: 4116,
    cat: 'kreator',
    engine: 'sf',
    ms: 1500,
    sfSrc: { js: 'https://raw.githubusercontent.com/Akbar675-prog/stockfish/refs/heads/main/stockfish-19-lite-single.js', wasm: 'https://raw.githubusercontent.com/Akbar675-prog/stockfish/refs/heads/main/stockfish-19-lite-single.wasm' },
    flag: '',
    sub: 'Stockfish · tanpa batas',
    say: "I know person who added me into this place. Whatever, let's play",
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/mr_h_unstopable_chess_grandmaster.png',
    av: {}
  },
  {
    id: 'mrbeast',
    name: 'MrBeast',
    elo: 1100,
    cat: 'kreator',
    flag: '🇺🇸',
    say: "WHAT'S UP GUYS! Today I'm going to be giving away some expensive pieces to random players! Wanna do this?",
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Jimmy.png',
    depth: 2, noise: 15, rand: 0, q: 1,
    av: {}
  },
  {
    id: 'mark_rober',
    name: 'Mark Rober',
    elo: 1200,
    cat: 'kreator',
    flag: '🇺🇸',
    say: "I'm so stoked to beat you at this game of chess.",
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Mark_Rober.png',
    depth: 2, noise: 10, rand: 0, q: 2,
    av: {}
  },
  {
    id: 'fabiano_caruana',
    name: 'Fabiano Caruana',
    elo: 2844,
    cat: 'master',
    engine: 'sf', sfElo: 2844,
    flag: '🇺🇸',
    sub: 'Grandmaster · mesin dibatasi',
    say: "You work for a long period of time and the results don't really show, but at some point everything just comes together and you start to play better, or get more confidence.",
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Fabiano.png',
    av: {}
  },
  {
    id: 'anatoly_kasparov',
    name: 'Anatoly Kasparov',
    elo: 2780,
    cat: 'master',
    engine: 'sf', sfElo: 2780,
    flag: '🇷🇺',
    sub: 'Grandmaster · mesin dibatasi',
    say: 'Blunders rarely travel alone.',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Anatoly.png',
    av: {}
  },
  {
    id: 'brando_windah',
    name: 'Brando Franco Windah',
    elo: 587,
    cat: 'kreator',
    flag: '🇮🇩',
    say: 'Anjing lu ya semua..',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Windah.png',
    depth: 1, noise: 145, rand: 0.23, q: 0,
    av: {}
  },
  {
    id: 'yudistira_ardhana',
    name: 'Yudistira Ardhana',
    elo: 742,
    cat: 'kreator',
    flag: '🇮🇩',
    say: 'Aduh, ster gue ketangkep... tapi tenang guys, ini semua masih bagian dari trik sulap, kita lihat langkah berikutnya!',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Yudist.png',
    depth: 1, noise: 100, rand: 0.1, q: 0,
    av: {}
  },
  {
    id: 'dr_nakamura',
    name: 'Dr. Nakamura',
    elo: 1200,
    cat: 'kreator',
    flag: '🇺🇸',
    say: 'Welcome back to my disrespect speedrun. Ready to play?',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Dr_Nakamura.png',
    depth: 2, noise: 10, rand: 0, q: 2,
    av: {}
  },
  {
    id: 'frosty',
    name: 'Frosty',
    elo: 1350,
    cat: 'bots_special',
    flag: '🇺🇸',
    say: 'A-aku... HIDUP!!!!!! AHH!!!!!!',
    avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Frosty.png',
    event: 'frosty',
    depth: 2, noise: 10, rand: 0, q: 2,
    av: {}
  },
  ext(B('clown', 'The Clown', 300, 'pemula', 'Honk honk! Siap-siap tertawa!', 1, 300, 0.6, 0, {}), { file: 'The_Clown', flag: '', norate: true }),
  B('bima', 'Bima', 400, 'pemula', 'Hai, aku Bima! Ayo main!', 1, 220, 0.40, 0, {}),
  B('sari', 'Sari', 500, 'pemula', 'Halo, aku Sari. Semoga beruntung!', 1, 180, 0.30, 0, {}),
  B('dito', 'Dito', 600, 'pemula', 'Aku Dito. Jangan terburu-buru ya.', 1, 140, 0.22, 0, {}),
  B('lina', 'Lina', 700, 'pemula', 'Hai, aku Lina! Siap bermain?', 1, 110, 0.12, 0, {}),
  B('raka', 'Raka', 800, 'pemula', 'Aku Raka. Ayo seru-seruan!', 1, 80, 0.05, 0, {}),
  B('nia', 'Nia', 900, 'menengah', 'Aku Nia. Aku mulai paham taktik, lho.', 2, 70, 0.08, 0, {}),
  B('joko', 'Joko', 1000, 'menengah', 'Joko di sini. Awas jebakanku!', 2, 30, 0, 1, {}),
  B('maya', 'Maya', 1100, 'menengah', 'Aku Maya. Pikirkan langkahmu baik-baik.', 2, 15, 0, 1, {}),
  B('andi', 'Andi', 1200, 'menengah', 'Andi siap. Mari bermain serius.', 2, 10, 0, 2, {}),
  B('putri', 'Putri', 1300, 'menengah', 'Aku Putri. Jangan remehkan aku.', 2, 0, 0, 3, {}),
  B('rafi', 'Rafi', 1400, 'lanjutan', 'Aku Rafi. Aku sudah berpengalaman.', 3, 0, 0, 2, {}),
  B('zahra', 'Zahra', 1500, 'lanjutan', 'Zahra di sini. Bersiaplah menghadapi taktikku.', 3, 0, 0, 4, {}),
  ext(B('turk', 'Turk', 1600, 'lanjutan', 'Aku Turk, sang automaton catur. Mari bermain.', 3, 0, 0, 6, {}), { file: 'Turk', flag: '🇹🇷', norate: true }),
  { id: 'fischer', name: 'Robert James Fischer', file: 'Bobby', elo: 2785, cat: 'master', engine: 'sf', sfElo: 2785, flag: '🇺🇸', sub: 'Grandmaster · mesin dibatasi',
    say: 'Aku percaya pada langkah yang bagus. Ayo bermain!' },
  { id: 'volen', name: 'Volen Dyulgerov', file: 'Witty', elo: 2100, cat: 'lanjutan', engine: 'sf', sfElo: 2100, flag: '🇧🇬', sub: 'Master · mesin dibatasi',
    say: 'Siap menghadapi gaya bermain yang unik dan penuh kejutan?' },
  { id: 'hikaru', name: 'Hikaru', file: 'Hikaru', elo: 2800, cat: 'master', engine: 'sf', sfElo: 2800, flag: '🇺🇸', sub: 'Grandmaster · mesin dibatasi',
    say: 'Hikaru di sini. Cepat dan tajam, siap?' },
  { id: 'magnus', name: 'Magnus Carlsen', file: 'Magnus_Carlsen', elo: 2850, cat: 'master', engine: 'sf', sfElo: 2850, flag: '🇳🇴', sub: 'Grandmaster · mesin dibatasi',
    say: 'Magnus Carlsen. Tunjukkan permainan terbaikmu.' },
  { id: 'stockfish', name: 'Stockfish 19', file: 'Stockfish-25', elo: 3400, cat: 'mesin', engine: 'sf', flag: '', level: 25, sub: 'Level 25 · NNUE',
    say: 'Stockfish 19 NNUE, level 25. Semoga berhasil!' }
];
var LV = BOTS.filter(function (b) { return b.engine !== 'sf' && !b.norate && !b.event; });

var FROST = CONFIG.baseUrl + '/raw/customable/in_game/piece/frost_texture/';
var EVENTS = {
  frosty: {
    name: 'Frosty',
    bg: FROST + 'event_background/background.png',
    board: FROST + 'chess_table/frosty_table-1.png',
    pieces: FROST + 'pieces/',
    pieceList: ['wp', 'wn', 'wb', 'wr', 'wq', 'wk', 'bp', 'bn', 'bb', 'br', 'bq', 'bk']
  }
};
var evtActive = null;
var evtBg = null;

function hasUnlock(id) { return !!(profile && profile.unlocks && profile.unlocks.indexOf(id) >= 0); }
function paintBg() {
  var a = $('app'), url = evtBg || pick(BGS, S.bg)[4] || null;
  if (url) {
    a.style.backgroundImage = 'url("' + url + '")';
    a.style.backgroundSize = 'cover';
    a.style.backgroundPosition = 'center';
  } else a.style.backgroundImage = '';
}
function setEventBg(url) { evtBg = url || null; paintBg(); }
function openEventReward(id) {
var E = EVENTS[id];
openSheet('<h3>Hadiah ' + esc(E.name) + '!</h3><p class="sub">Kamu mengalahkan ' + esc(E.name) + ' dengan sempurna (3 mahkota). Tema Frosty terbuka di Corak.</p>' +
  '<div class="evr"><img src="' + E.pieces + 'bq.png" alt="Menteri hitam"><img class="bd" src="' + E.board + '" alt="Papan"><img src="' + E.pieces + 'wq.png" alt="Menteri putih"></div>' +
  '<div class="btns"><button class="btn" data-a="ok">Mantap!</button></div>',
  { bind: function (r) { r.querySelector('[data-a="ok"]').onclick = closeSheet; } });
}

var AVURL = CONFIG.baseUrl + CONFIG.paths.botsAvatars;
function avatarSvg(b) {
  if (b && b.avatarUrl) return '<img class="avsvg" src="' + b.avatarUrl + '" alt="' + esc(b.name) + '" draggable="false">';
  if (b && b.coachUrl) return '<img class="avsvg" src="' + b.coachUrl + '" alt="' + esc(b.name) + '" draggable="false">';
  return '<img class="avsvg" src="' + AVURL + encodeURIComponent(b.file || b.name) + '.png" alt="' + esc(b.name) + '" draggable="false">';
}

function crownIcons(n) {
  var s = '', i;
  for (i = 0; i < n; i++) s += '<svg viewBox="0 0 60 50" fill="#f5c32c" stroke="#f5c32c" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><use href="#crown"/></svg>';
  return s;
}

// Title untuk acara GM PvP
[['mikhail_tal','GM','Lama'],['fischer','GM','Lama'],['garry_kasparov','GM','Lama'],['anatoly_kasparov','GM','Lama'],
 ['magnus','GM','Baru'],['hikaru','GM','Baru'],['fabiano_caruana','GM','Baru'],['gotham_chess','IM','Baru'],['volen','CM','Baru']
].forEach(function (x) { BOTS.forEach(function (b) { if (b.id === x[0]) { b.title = x[1]; b.era = x[2]; } }); });
