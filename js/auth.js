'use strict';
function enterHome() {
  var th = (profile && !guest && profile.theme) || {};
  S.board = th.board || 'green'; S.pcs = th.pcs || 'std'; S.bg = th.bg || 'def';
  applyLook();
  loadCoach(); syncCoachUI(); show('home'); loadHistory();
}
var authMode = 'login';
function setMode(m) {
  authMode = m;
  $('nameWrap').hidden = (m !== 'signup');
  $('emTitle').textContent = m === 'signup' ? 'Daftar' : 'Masuk';
  $('emSubmit').textContent = m === 'signup' ? 'Daftar' : 'Masuk';
  $('modeTog').textContent = m === 'signup' ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar';
  $('inPass').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
  $('emailErr').textContent = '';
}
$('btnLogin').onclick = function () { setMode('login'); show('email'); };
$('btnEmail').onclick = function () { setMode('signup'); show('email'); };
$('modeTog').onclick = function () { setMode(authMode === 'login' ? 'signup' : 'login'); };
$('emBack').onclick = function () { show('welcome'); };
$('btnGuest').onclick = function () { guest = true; profile = newProfile('', 'Tamu'); lsSet(HIST_KEY, '[]'); resetSession(); enterHome(); };
$('pwTog').onclick = function () {
  var i = $('inPass'), sh = i.type === 'password';
  i.type = sh ? 'text' : 'password'; $('pwTog').textContent = sh ? 'Sembunyi' : 'Lihat';
};
$('emailForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var em = $('inEmail').value.trim().toLowerCase(), nm = $('inName').value.trim().slice(0, 18), pw = $('inPass').value;
  var err = $('emailErr'), btn = $('emSubmit');
  var isSignup = (authMode === 'signup');
  if (!VC.ok()) { err.textContent = 'Server belum terhubung. Kamu tetap bisa bermain sebagai Tamu.'; return; }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { err.textContent = 'Masukkan alamat email yang valid.'; return; }
  if (pw.length < 8) { err.textContent = 'Kata sandi minimal 8 karakter.'; return; }
  if (isSignup && !nm) { err.textContent = 'Isi nama pemain.'; return; }
  btn.disabled = true; err.textContent = '';
  var job = isSignup
    ? VC.signUp(em, pw, nm).then(function (r) { if (r.needsConfirm) { toast('Cek email untuk konfirmasi, lalu masuk.'); setMode('login'); return false; } return true; })
    : VC.signIn(em, pw).then(function () { return true; });
  job.then(function (go) {
    if (!go) return;
    return VC.getProfile().then(function (p) {
      guest = false; profile = p; $('inPass').value = ''; resetSession();
      if (isSignup) { loadCoach(); loadHistory(); openCoachScreen('home'); }
      else { enterHome(); openPendingReview(); }
    });
  }).catch(function (ex) { err.textContent = VC.errText(ex); }).then(function () { btn.disabled = false; });
});
