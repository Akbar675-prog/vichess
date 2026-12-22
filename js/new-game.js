'use strict';
$('ngBack').onclick = function () { show('home'); };
$('timeBtn').onclick = function () {
  var open = $('timeBtn').getAttribute('aria-expanded') === 'true';
  $('timeBtn').setAttribute('aria-expanded', String(!open)); $('timeMenu').hidden = open;
};
function nearestLevel() {
  var best = LV[0];
  LV.forEach(function (l) { if (Math.abs(l.elo - profile.elo) < Math.abs(best.elo - profile.elo)) best = l; });
  return best;
}
function startRated() { startGame({ mode: 'rated', lv: nearestLevel() }); }
$('ngStart').onclick = function () { pvpSearch(); };
$('ngFriend').onclick = function () { startGame({ mode: 'friend' }); };

var botSel = null, botCol = 'w', botDlgSeen = false;
function botById(id) { return BOTS.filter(function (b) { return b.id === id; })[0]; }
function recommended() {
  var e = profile ? profile.elo : 800;
  return LV.slice().sort(function (a, b) { return Math.abs(a.elo - e) - Math.abs(b.elo - e) || a.elo - b.elo; })
    .slice(0, 5).sort(function (a, b) { return a.elo - b.elo; });
}
function crownsOf(b) { return (profile && profile.crowns && profile.crowns[b.id]) || 0; }
function botCell(b) {
  var n = crownsOf(b);
  return '<button class="bc' + (botSel && botSel.id === b.id ? ' on' : '') + '" data-b="' + b.id + '" aria-label="' + esc(b.name) + ', ' + b.elo + '">' +
    avatarSvg(b) + (n ? '<span class="crowns">' + crownIcons(n) + '</span>' : '') + '</button>';
}
function updatePlayBtn() {
  var el = $('bPlay'); if (!el) return;
  if (botSel && botSel.engine === 'sf' && SF.state === 'loading') { el.textContent = 'Memuat Stockfish 19…'; el.disabled = true; }
  else if (botSel && botSel.engine === 'sf' && SF.state === 'error') { el.textContent = 'Muat ulang Stockfish'; el.disabled = false; }
  else { el.textContent = 'Bermain'; el.disabled = false; }
}
function renderBotScreen() {
  var b = botSel;
  $('bhAv').innerHTML = avatarSvg(b); $('bhMsg').textContent = b.say;
  $('bhName').textContent = b.name; $('bhElo').textContent = b.elo; $('bhFlag').textContent = b.flag || '';
  $('bhSub').textContent = b.sub || ''; $('bhSub').hidden = !b.sub;
  $('botTop').innerHTML = recommended().map(botCell).join('');
  $('botCats').innerHTML = CATS.map(function (c) {
    var list = BOTS.filter(function (x) { return x.cat === c.id; });
    return '<div class="bcat"><b>' + c.name + '</b><span>' + list.length + '</span></div><div class="bgrid">' + list.map(botCell).join('') + '</div>';
  }).join('');
  document.querySelectorAll('#bCols .cb').forEach(function (x) {
    var on = x.dataset.c === botCol; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on));
  });
  updatePlayBtn();
}
function selectBot(b, scroll) {
  botSel = b; renderBotScreen();
  if (scroll) { var sc = $('botScroll'); if (sc.scrollTo) sc.scrollTo({ top: 0, behavior: 'smooth' }); else sc.scrollTop = 0; }
  if (b.engine === 'sf' && (SF.state !== 'ready' || SF.key !== sfKey(b))) sfLoad(b).catch(function () {});
}
function openDlg() { $('dlg').hidden = false; $('dlgOk').focus(); }
function closeDlg() { $('dlg').hidden = true; }
$('dlgOk').onclick = $('dlgX').onclick = $('dlgBack').onclick = closeDlg;
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('dlg').hidden) closeDlg(); });
function openBotScreen() {
  if (!profile.crowns) profile.crowns = {};
  if (!botSel) botSel = recommended().filter(function (b) { return b.elo <= profile.elo; }).pop() || recommended()[0];
  renderBotScreen(); show('bot'); $('botScroll').scrollTop = 0;
  if (!botDlgSeen) { botDlgSeen = true; openDlg(); }
}
$('ngBot').onclick = openBotScreen;
$('bBack').onclick = function () { show('new'); };
$('s-bot').addEventListener('click', function (e) {
  var c = e.target.closest ? e.target.closest('.bc') : null;
  if (c) { selectBot(botById(c.dataset.b), true); return; }
  var k = e.target.closest ? e.target.closest('.cb') : null;
  if (k) { botCol = k.dataset.c; renderBotScreen(); }
});
$('bTime').onclick = function () {
  openSheet('<h3>Waktu</h3><div class="seg"><button class="on">Cepat<small>10 mnt</small></button></div><p class="hint" style="margin-top:14px">Pilihan waktu lain menyusul.</p><div class="btns"><button class="btn ghost" data-a="ok">Tutup</button></div>',
    { bind: function (root) { root.querySelector('[data-a="ok"]').onclick = closeSheet; } });
};
$('bPlay').onclick = function () {
  var b = botSel; if (!b) return;
  if (b.engine === 'sf' && (SF.state !== 'ready' || SF.key !== sfKey(b))) {
    if (SF.state !== 'loading' || SF.key !== sfKey(b)) sfLoad(b).catch(function () {});
    return;
  }
  startGame({ mode: 'bot', lv: b, you: botCol === 'r' ? null : botCol });
};

