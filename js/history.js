'use strict';
var HIST_KEY = 'vichess.history.v1';
var HIST = [];
var histFilter = 'all', histShowAll = false;
var curReviewGame = null, rpIdx = 0;

function readLocalHist() {
try { var a = JSON.parse(lsGet(HIST_KEY) || '[]'); return Array.isArray(a) ? a : []; }
catch (e) { return []; }
}
function useServerHist() { return !guest && VC.ok() && profile && profile.id; }
function resetSession() {
HIST = [];
histFilter = 'all'; histShowAll = false;
lastSavedGame = null; lastRes = null; curReviewGame = null;
botSel = null; botCol = 'w'; botDlgSeen = false;
S.board = 'green'; S.pcs = 'std'; S.bg = 'def';
lsSet(SET_KEY, JSON.stringify(S));
try { applyLook(); } catch (e) {}
try { $('histTabs').querySelectorAll('.htab').forEach(function (x) { x.classList.toggle('on', x.dataset.f === 'all'); }); } catch (e) {}
try { renderHistory(); } catch (e) {}
}

function saveHistoryAll(item) {
if (item && item.shared) return; // ulasan orang lain tidak masuk riwayat sendiri
if (!useServerHist()) { lsSet(HIST_KEY, JSON.stringify(HIST.slice(0, 60))); return; }
if (item) VC.histSave(item).catch(function (e) { console.error('histSave', e); });
}
function loadHistory() {
HIST = [];
if (!useServerHist()) { HIST = readLocalHist(); try { renderHistory(); } catch (e) {} return Promise.resolve(); }
try { renderHistory(); } catch (e) {}
return VC.histLoad(60).then(function (rows) {
  HIST = rows; try { renderHistory(); } catch (e) {}
}).catch(function (e) { console.error('histLoad', e); toast('Riwayat gagal dimuat dari server.'); });
}

function saveMatchRecord(res, reason, eloBefore, eloAfter, eloDelta) {
  if (!G || !G.hist.length) return null;
  var you = G.you, opp = you === 'w' ? 'b' : 'w';
  var myRes = res === 'd' ? 'd' : (res === you ? 'w' : 'l');
  var oppIsBot = G.mode === 'bot' || G.mode === 'rated';
  var item = {
    id: Date.now() + '_' + Math.floor(Math.random() * 10000),
    sid: newSid(),
    ts: Date.now(),
    mode: G.mode,
    you: you,
    res: res,
    myRes: myRes,
    reason: reason,
    oppName: G.names[opp],
    oppElo: G.elos[opp],
    oppBotId: oppIsBot && G.lv ? G.lv.id : null,
    oppBotFile: oppIsBot && G.lv ? (G.lv.file || G.lv.name) : null,
    oppBotUrl: oppIsBot && G.lv ? (G.lv.avatarUrl || null) : null,
    oppCoachUrl: oppIsBot && G.lv && G.lv.coachUrl ? G.lv.coachUrl : null,
    oppAv: G.oppAv || null,
    myName: G.names[you],
    myElo: fmtElo(profile),
    myAv: profile ? profile.avatar : null,
    eloBefore: eloBefore,
    eloAfter: eloAfter,
    eloDelta: eloDelta,
    moves: G.hist.map(function (h) { return { uci: uciOf(h.m), san: h.san }; }),
    moveCount: G.hist.length,
    review: null
  };
  HIST.unshift(item);
  saveHistoryAll(item);
  return item;
}

function oppAvHtml(g) {
  if (g.oppCoachUrl) return '<img src="' + esc(g.oppCoachUrl) + '" alt="">';
  if (g.oppBotUrl) return '<img src="' + esc(g.oppBotUrl) + '" alt="">';
  if (g.oppBotFile) return '<img src="' + AVURL + encodeURIComponent(g.oppBotFile) + '.png" alt="">';
  if (g.oppAv) return '<img src="' + esc(g.oppAv) + '" alt="">';
  return esc(initial(g.oppName));
}
function modeIconHtml(mode) {
  if (mode === 'bot') return '<svg viewBox="0 0 24 24" fill="#9fb2c7"><rect x="3" y="4" width="18" height="13" rx="2"/><circle cx="9" cy="10" r="1.5" fill="#1d1c1a"/><circle cx="15" cy="10" r="1.5" fill="#1d1c1a"/><rect x="8" y="18" width="8" height="2" rx="1"/></svg>';
  if (mode === 'friend') return '<svg viewBox="0 0 24 24" fill="#bfbab0"><circle cx="9" cy="8" r="3.5"/><path d="M2 19c0-4 3-6.5 7-6.5s7 2.5 7 6.5z"/><circle cx="16.5" cy="9" r="3"/><path d="M13 19c0-3 2-5 5-5s4 2 4 5z"/></svg>';
  return '<svg viewBox="0 0 48 48"><rect x="19" y="3" width="10" height="6" rx="2" fill="#6aa23a"/><circle cx="24" cy="27" r="17" fill="#81b64c"/><circle cx="24" cy="27" r="13" fill="#f4f2ee"/><path d="M24 27L21 16" stroke="#2f2d2a" stroke-width="3" stroke-linecap="round"/></svg>';
}

function renderHistory() {
  var box = $('histBox'), allBtn = $('histAllBtn'), cnt = $('histCount');
  if (!box) return;
  cnt.textContent = HIST.length;
  var list = HIST.filter(function (g) { return histFilter === 'all' || g.myRes === histFilter; });
  if (!list.length) {
    box.innerHTML = '<div class="h-empty">Belum ada riwayat permainan' + (histFilter !== 'all' ? ' untuk filter ini' : '') + '.</div>';
    allBtn.hidden = true;
    return;
  }
  var shown = histShowAll ? list : list.slice(0, 5);
  box.innerHTML = '<div class="hist-list">' + shown.map(function (g) {
    var myK = g.you === 'w' ? 'w' : 'b';
    var acc = g.review ? (g.review.acc[myK] + '%') : '-';
    var badge = g.myRes === 'w' ? '+' : (g.myRes === 'l' ? '−' : '=');
    var lbl = g.mode === 'online' ? 'Online' : g.mode === 'rated' ? 'Cepat' : g.mode === 'bot' ? 'Bot' : 'Lokal';
    var movesFull = Math.ceil(g.moveCount / 2);
    return '<button class="hrow" data-gid="' + esc(g.id) + '">' +
      '<span class="hmode">' + modeIconHtml(g.mode) + '</span>' +
      '<span class="hav">' + oppAvHtml(g) + '</span>' +
      '<span class="hinfo"><div class="hname-row"><b>' + esc(g.oppName) + '</b><span>(' + esc(g.oppElo) + ')</span></div>' +
      '<div class="hsub">' + lbl + ' · ' + movesFull + ' langkah · ' + esc(REASON[g.reason] || '') + '</div></span>' +
      '<span class="hbadge ' + g.myRes + '">' + badge + '</span>' +
      '<span class="hacc' + (g.review ? '' : ' un') + '">' + acc + '</span>' +
      '</button>';
  }).join('') + '</div>';
  allBtn.hidden = list.length <= 5;
  allBtn.textContent = histShowAll ? 'Tampilkan Lebih Sedikit' : 'Lihat Semua Partai (' + list.length + ')';
  box.querySelectorAll('[data-gid]').forEach(function (btn) {
    btn.onclick = function () {
      var g = HIST.filter(function (x) { return x.id === btn.dataset.gid; })[0];
      if (g) openReview(g);
    };
  });
}
$('histTabs').addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('.htab') : null;
  if (!b) return;
  histFilter = b.dataset.f;
  $('histTabs').querySelectorAll('.htab').forEach(function (x) { x.classList.toggle('on', x === b); });
  try { renderHistory(); } catch (er) { console.error(er); }
});
$('histAllBtn').onclick = function () { histShowAll = !histShowAll; try { renderHistory(); } catch (er) { console.error(er); } };
