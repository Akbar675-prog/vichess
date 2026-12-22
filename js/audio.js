'use strict';
var MUTE_KEY = 'vichess.muted.v1';
var isMuted = lsGet(MUTE_KEY) === '1';
var audioUnlocked = false;
var SFX = {};
var brilliantPlayedIds = {};

function soundUrl(key) {
  if (key === 'brilliant') return CONFIG.baseUrl + CONFIG.sounds.brilliant;
  var f = CONFIG.sounds.files[key];
  return f ? (CONFIG.baseUrl + CONFIG.sounds.inGameBase + f) : '';
}
function preloadAllSounds() {
  var keys = Object.keys(CONFIG.sounds.files).concat(['brilliant']);
  keys.forEach(function (k) {
    try {
      var a = new Audio();
      a.preload = 'auto';
      a.src = soundUrl(k);
      a.onerror = function () {};
      SFX[k] = a;
    } catch (e) {}
  });
}
function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
  } catch (e) {}
}
document.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
document.addEventListener('keydown', unlockAudio, { once: true, passive: true });

function playSfx(key) {
  if (isMuted) return;
  var base = SFX[key];
  if (!base) return;
  try {
    var a = base.cloneNode(true);
    a.volume = 1;
    var p = a.play();
    if (p && p.catch) p.catch(function () {});
  } catch (e) {}
}
function playMoveSound(m, san, isSelf) {
  if (san && san.indexOf('#') >= 0) { playSfx('game_end'); return; }
  if (san && san.indexOf('+') >= 0) { playSfx('move_check'); return; }
  if (m && m.promo) { playSfx('promote'); return; }
  if (m && (m.flag === 'K' || m.flag === 'Q')) { playSfx('castle'); return; }
  if (m && m.cap) { playSfx('crm_capture'); return; }
  playSfx(isSelf ? 'move_self' : 'move_opponent');
}
function updateMuteIcons() {
  var path = isMuted
    ? '<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>'
    : '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>';
  document.querySelectorAll('[data-mute]').forEach(function (b) {
    b.classList.toggle('muted', isMuted);
    b.setAttribute('aria-label', isMuted ? 'Aktifkan suara' : 'Bisukan suara');
    var s = b.querySelector('svg');
    if (s) s.innerHTML = path;
  });
}
document.addEventListener('click', function (e) {
  var mb = e.target.closest ? e.target.closest('[data-mute]') : null;
  if (!mb) return;
  isMuted = !isMuted;
  lsSet(MUTE_KEY, isMuted ? '1' : '0');
  updateMuteIcons();
  if (isMuted) stopCoachGreeting();
});

