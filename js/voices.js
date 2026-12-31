'use strict';
/* Suara pelatih siap pakai. Untuk menambah suara, cukup ganti /coach-voices.json. */
var VOICE_BASE = 'https://vichess-assets.visora.my.id/';
var VOICE = {};
fetch('/coach-voices.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  .then(function (list) {
    list.forEach(function (v) {
      var c = VOICE[v.coach] = VOICE[v.coach] || {};
      (c[v.category] = c[v.category] || []).push({ text: v.text, src: VOICE_BASE + v.path });
    });
  }).catch(function (e) { console.warn('manifest suara', e); });
function voiceClip(id, cat, n) {
  var l = VOICE[id] && VOICE[id][cat];
  return l ? l[n % l.length] : null;
}
/* untuk langkah lawan: buang kalimat yang ditujukan ke pemain ("you", "keep", dst.) */
var TO_PLAYER = /\b(you\w*|keep|breathe|think again|look again|check)\b/i;
function oppClip(id, cat, n) {
  var l = ((VOICE[id] && VOICE[id][cat]) || []).filter(function (c) { return !TO_PLAYER.test(c.text); });
  return l.length ? l[n % l.length] : null;
}
/* bergiliran 1, 2, 3 supaya tidak mengulang kalimat yang sama */
function nextClip(id, cat) {
  var k = 'vichess.voice.' + id + '.' + cat, n = +lsGet(k) || 0, c = voiceClip(id, cat, n);
  if (c) lsSet(k, String(n + 1));
  return c;
}
