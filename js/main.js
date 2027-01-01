'use strict';
preloadAllSounds();
updateMuteIcons();
syncCoachUI();
applyLook();
VC.init().then(function (ok) { return ok ? VC.restore() : null; }).then(function (p) {
  var sid = reviewSidFromPath(); // dibaca dulu: enterHome() mengembalikan alamat ke "/"
  if (p) { profile = p; guest = false; enterHome(); if (sid) openReviewBySid(sid); else routeInit(); return; }
  if (sid && readLocalHist().some(function (g) { return g.sid === sid; })) { // tamu membuka partainya sendiri
    guest = true; profile = newProfile('', 'Tamu'); enterHome(); openReviewBySid(sid); return;
  }
  show('welcome');
  if (sid) { pendingSid = sid; toast('Masuk dulu untuk membuka ulasan ini.'); }
});
