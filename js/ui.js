'use strict';
function saveProfile() {
if (guest || !profile || !VC.ok()) return Promise.resolve();
return Promise.resolve(VC.saveCrowns(profile.crowns || {}));
}
function avInner(p) { return p && p.avatar ? '<img src="' + esc(p.avatar) + '" alt="">' : esc(initial(p ? p.name : '?')); }
function fmtElo(p, gamesBefore) { var g = gamesBefore === undefined ? p.games : gamesBefore; return p.elo + (g < PROV ? '?' : ''); }
function newProfile(email, name) { return { email: email, name: name, elo: 800, games: 0, w: 0, d: 0, l: 0, crowns: {}, unlocks: [] }; }
var toastT = null;
function toast(msg) {
  var t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, Math.max(2200, String(msg).length * 55));
}

var PIECE_NAMES = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };
var WOOD_PIECE_BASE = 'https://vichess-assets.visora.my.id/raw/customable/in_game/piece/wood_texture';

function pcSvg(ch) {
var w = isW(ch), t = ch.toLowerCase(), code = (w ? 'w' : 'b') + t;
var E = evtActive || (S.pcs === 'frost' ? EVENTS.frosty : null);
if (E && E.pieceList.indexOf(code) >= 0)
  return '<img class="pc ' + (w ? 'w' : 'b') + '" src="' + E.pieces + code + '.png" alt="" draggable="false">';
var style = E ? 'std' : S.pcs;
if (style === 'wood') {
  var woodUrl = WOOD_PIECE_BASE + '/' + (w ? 'white_piece' : 'black_piece') + '/' + code + '.png';
  return '<img class="pc ' + (w ? 'w' : 'b') + '" src="' + woodUrl + '" alt="" draggable="false">';
}
if (style === 'std') {
  var url = CONFIG.baseUrl + CONFIG.paths.rawPieces + 'color_piece_' + (w ? 'white' : 'black') + '_' + PIECE_NAMES[t] + '.svg';
  return '<img class="pc ' + (w ? 'w' : 'b') + '" src="' + url + '" alt="" draggable="false">';
}
return '<svg class="pc ' + (w ? 'w' : 'b') + '" viewBox="0 0 100 100" aria-hidden="true"><use href="#p-' + t + '"/></svg>';
}

var SCREENS = ['welcome', 'email', 'coach', 'home', 'new', 'bot', 'vscoach', 'game', 'more', 'settings', 'splay', 'slive', 'corak', 'puzzle', 'solve', 'review', 'revplay', 'result', 'profile', 'editprof'];
function show(n) {
  if (n !== 'coach') stopCoachGreeting();
  SCREENS.forEach(function (s) { $('s-' + s).hidden = (s !== n); });
  if (n !== 'game' && n !== 'result') evtActive = null;
  setEventBg(n === 'bot' && botSel && botSel.event ? EVENTS[botSel.event].bg
    : ((n === 'game' || n === 'result') && evtActive ? evtActive.bg : null));
  if (n === 'home') {
    renderNav('navHome', 'home');
    try { renderHome(); } catch (e) { console.error('renderHome', e); }
  }
  if (n === 'puzzle') { renderNav('navPuzzle', 'puzzle'); renderPuzzleMap(); pzSync(); }
  if (n === 'solve') $('svAv').src = coachImgUrl(coachById(coachSelId));
  if (n === 'new') syncCoachUI();
  if (n === 'more') { renderNav('navMore', 'more'); try { renderMore(); } catch (e) { console.error('renderMore', e); } }
  if (n === 'settings') renderSettings();
  if (n === 'splay') renderSplay();
  if (n === 'slive') renderSlive();
  if (n === 'corak') renderCorak();
  updateMuteIcons();
  if (typeof syncReviewUrl === 'function') syncReviewUrl(n);
}
var sheetClose = null, sheetLock = false;
function openSheet(html, opts) {
  opts = opts || {};
  $('sheetBody').innerHTML = html;
  $('sheet').hidden = false;
  sheetClose = opts.onClose || null; sheetLock = !!opts.lock;
  if (opts.bind) opts.bind($('sheetBody'));
}
function closeSheet() {
  $('sheet').hidden = true;
  var c = sheetClose; sheetClose = null; sheetLock = false;
  if (c) c();
}
$('sheetBack').addEventListener('click', function () { if (!sheetLock) closeSheet(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden && !sheetLock) closeSheet(); });
function confirmSheet(title, text, okLabel, onOk) {
  openSheet('<h3>' + esc(title) + '</h3><p class="sub">' + esc(text) + '</p><div class="btns"><div class="row2"><button class="btn ghost" data-a="no">Batal</button><button class="btn" data-a="ok">' + esc(okLabel) + '</button></div></div>', {
    bind: function (root) {
      root.querySelector('[data-a="no"]').onclick = closeSheet;
      root.querySelector('[data-a="ok"]').onclick = function () { closeSheet(); onOk(); };
    }
  });
}
