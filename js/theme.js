'use strict';
var BOARDS = [
  ['green', 'Hijau', '#eeeed2', '#769656'],
  ['wood', 'Kayu', '#e6c690', '#9a6535'],
  ['wood1', 'Kayu 1', '#e6c690', '#9a6535', 'https://vichess-assets.visora.my.id/raw/customable/in_game/piece/wood_texture/chess_table/wood_table-1.png'],
  ['wood2', 'Kayu 2', '#e6c690', '#9a6535', 'https://vichess-assets.visora.my.id/raw/customable/in_game/piece/wood_texture/chess_table/wood_table-2.png'],
  ['wood3', 'Kayu 3', '#e6c690', '#9a6535', 'https://vichess-assets.visora.my.id/raw/customable/in_game/piece/wood_texture/chess_table/wood_table-3.png'],
  ['brown', 'Cokelat', '#f0d9b5', '#b58863'],
  ['ice', 'Biru Es', '#dee3e6', '#8ca2ad'],
  ['purple', 'Ungu', '#f0f0f0', '#8877b7'],
  ['blue', 'Biru', '#eaf0fb', '#4f93f5'],
  ['pink', 'Merah Muda', '#f5eff0', '#ec91a5'],
  ['frosty', 'Frosty', '#cfe8f5', '#7fb2d6', FROST + 'chess_table/frosty_table-1.png', 'frosty']
];
var PCS = [['std', 'Standar'], ['wood', 'Kayu'], ['frost', 'Frosty', 'frosty']];
var BGS = [
  ['def', 'Bawaan', '#262421', '#1b1a18'],
  ['black', 'Hitam', '#171717', '#0c0c0c'],
  ['green', 'Hijau Tua', '#202b1e', '#141c12'],
  ['blue', 'Biru Malam', '#1f2631', '#141a22'],
  ['brown', 'Cokelat', '#2b2420', '#1d1815'],
  ['frosty', 'Frosty', '#1b2a38', '#0f1a24', FROST + 'event_background/background.png', 'frosty']
];
var SNDS = [['off', 'Tanpa Bunyi'], ['std', 'Bunyi Langkah']];
function pick(list, id) { return list.filter(function (x) { return x[0] === id; })[0] || list[0]; }
function unlocked(x, i) { return !x[i] || hasUnlock(x[i]); }
function applyLook() {
  if (pfNoLook) return;
  var lk = pick(BOARDS, S.board); if (lk[5] && !hasUnlock(lk[5])) S.board = 'green';
  if (S.pcs === 'frost' && !hasUnlock('frosty')) S.pcs = 'std';
  var lb = pick(BGS, S.bg); if (lb[5] && !hasUnlock(lb[5])) S.bg = 'def';

  var bd = pick(BOARDS, S.board), bg = pick(BGS, S.bg);
  ['board', 'cvBoard', 'rpBoard'].forEach(function (id) {
    var el = $(id); if (!el) return;
    el.className = 'board bd-' + bd[0] + ' pcs-' + S.pcs;
    el.style.setProperty('--sq-l', bd[2]); el.style.setProperty('--sq-d', bd[3]);
  });
  document.documentElement.style.setProperty('--bg', bg[2]);
  document.documentElement.style.setProperty('--bg-deep', bg[3]);
  paintBg();
}
var preloaded = {};
function preloadLook() {
  var urls = [], bd = pick(BOARDS, S.board);
  if (bd[4]) urls.push(bd[4]);
  'PNBRQKpnbrqk'.split('').forEach(function (ch) {
    var m = /src="([^"]+)"/.exec(pcSvg(ch)); if (m) urls.push(m[1]);
  });
  urls.forEach(function (u) {
    if (preloaded[u]) return;
    var im = new Image(); im.src = u; preloaded[u] = im;
    if (im.decode) im.decode().catch(function () {});
  });
}
var ckTab = 'board', ckBack = 'more';
function openCorak(from) { ckBack = from; show('corak'); }
$('ckBack').onclick = function () { show(ckBack); };
function renderCorak() {
  var tabs = [['board', 'Papan'], ['pcs', 'Buah catur'], ['bg', 'Latar Belakang'], ['snd', 'Bunyi']];
  $('ckTabs').innerHTML = tabs.map(function (t) {
    return '<button class="ct' + (t[0] === ckTab ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>';
  }).join('');
  $('ckTabs').querySelectorAll('[data-t]').forEach(function (x) {
    x.onclick = function () {
      ckTab = x.dataset.t;
      renderCorak();
    };
  });

  var L = $('ckList'), html = '';
  var tile = function (id, cur, inner, name) {
    return '<button class="cop' + (id === cur ? ' on' : '') + '" data-v="' + id + '" aria-label="' + name + '">' + inner + '</button>';
  };

  if (ckTab === 'board') {
    html = '<h5 class="csec">STANDAR</h5><div class="cgrid">' + BOARDS.filter(function (x) { return unlocked(x, 5); }).map(function (x) {
      var sw = x[4]
        ? '<span class="swb" style="display:block;background-image:url(\'' + x[4] + '\');background-size:cover;background-position:center;aspect-ratio:1/1"></span>'
        : '<span class="swb bd-' + x[0] + '" style="--sq-l:' + x[2] + ';--sq-d:' + x[3] + '"><i class="sq l"></i><i class="sq d"></i><i class="sq d"></i><i class="sq l"></i></span>';
      return tile(x[0], S.board, sw, x[1]);
    }).join('') + '</div>';
  } else if (ckTab === 'pcs') {
    html = '<h5 class="csec">GAYA BIDAK</h5><div class="cgrid wide">' + PCS.filter(function (x) { return unlocked(x, 2); }).map(function (x) {
      var oldP = S.pcs;
      S.pcs = x[0];
      var inner = '<span class="swp pcs-' + x[0] + '" style="--sq-l:#eeeed2;--sq-d:#769656"><i class="sq l">' + pcSvg('N') + '</i><i class="sq d">' + pcSvg('n') + '</i></span>';
      S.pcs = oldP;
      return '<div>' + tile(x[0], S.pcs, inner, x[1]) + '<div class="cnm">' + x[1] + '</div></div>';
    }).join('') + '</div>';
  } else if (ckTab === 'bg') {
    html = '<h5 class="csec">LATAR BELAKANG</h5><div class="cgrid wide">' + BGS.filter(function (x) { return unlocked(x, 5); }).map(function (x) {
      return '<div>' + tile(x[0], S.bg, '<span class="swb" style="display:block;background:linear-gradient(135deg,' + x[2] + ' 55%,' + x[3] + ' 55%);aspect-ratio:2/1.25"></span>', x[1]) + '<div class="cnm">' + x[1] + '</div></div>';
    }).join('') + '</div>';
  } else {
    html = '<h5 class="csec">BUNYI</h5>' + SNDS.map(function (x) {
      return '<button class="lrow" data-v="' + x[0] + '"><span class="lt">' + x[1] + '</span>' + (x[0] === S.snd ? '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '') + '</button>';
    }).join('');
  }

  L.innerHTML = html;
  L.querySelectorAll('[data-v]').forEach(function (x) {
    x.onclick = function () {
      var v = x.dataset.v;
      if (ckTab === 'board') S.board = v;
      else if (ckTab === 'pcs') S.pcs = v;
      else if (ckTab === 'bg') S.bg = v;
      else {
        S.snd = v;
        if (v === 'std') playSfx('move_self');
      }
      saveSet();
      renderCorak();
    };
  });

  var b = pick(BOARDS, S.board);
  var demo = fromFEN(START_FEN).board;
  var bh = '';
  for (var r = 0; r < 8; r++) {
    for (var c = 0; c < 8; c++) {
      var s = r * 8 + c, dk = (r + c) % 2 === 1, pc = demo[s];
      bh += '<div class="sq ' + (dk ? 'd' : 'l') + '" data-s="' + s + '">' + (pc ? pcSvg(pc) : '') + '</div>';
    }
  }
  if ($('cvBoard')) $('cvBoard').innerHTML = bh;
  applyLook();
  applyBoardImg($('cvBoard'), b, false);
}

function applyBoardImg(boardEl, bd, flip) {
  if (!boardEl) return;
  var u = bd && bd[4];
  boardEl.style.backgroundImage = u ? 'url("' + u + '")' : '';
  boardEl.style.backgroundSize = u ? '100% 100%' : '';
  boardEl.querySelectorAll('.sq').forEach(function (sq) {
    sq.classList.toggle('tex-sq', !!u);
    sq.style.backgroundImage = ''; sq.style.backgroundPosition = '';
  });
}
