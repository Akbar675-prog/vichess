'use strict';
preloadAllSounds();
updateMuteIcons();
syncCoachUI();
applyLook();
VC.init().then(function (ok) { return ok ? VC.restore() : null; }).then(function (p) {
  if (p) { profile = p; guest = false; enterHome(); routeInit(); } else show('welcome');
});
