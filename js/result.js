'use strict';
var lastSavedGame = null, lastRes = null;

function finishGame(res, reason, skipNet) {
  if (G.over) return;
  if (G.mode === 'online' && !skipNet) { VC.pvpAct(G.mid, 'end', res, reason).catch(function () {}); return; }
  if (G.timer) clearTimeout(G.timer);
  G.token++; G.thinking = false; G.over = { res: res, reason: reason }; sfAbort();
  if (reason !== 'mat') playSfx('game_end');
  renderGame();
  if (G.mode === 'online') {
    VC.unwatch(G.mid);
    var me = G.you, s0 = res === 'd' ? 0.5 : (res === me ? 1 : 0);
    var mine = { old: profile.elo, ne: profile.elo, delta: 0, g0: profile.games };
    profile.games++; if (s0 === 1) profile.w++; else if (s0 === 0) profile.l++; else profile.d++;
    lastSavedGame = saveMatchRecord(res, reason, mine.old, mine.ne, mine.delta);
    VC.getProfile().then(function (p) {
      if (!p) return;
      mine.ne = p.elo; mine.delta = p.elo - mine.old; profile = p;
      if (lastSavedGame) { lastSavedGame.eloAfter = p.elo; lastSavedGame.eloDelta = mine.delta; saveHistoryAll(lastSavedGame); }
      if (!$('s-result').hidden && lastRes) showResult(lastRes.res, lastRes.reason, lastRes.ec, lastRes.cr, lastRes.gv);
    }).catch(function () {});
    showResult(res, reason, mine, 0, lastSavedGame);
    return;
  }
  var ec = null, cr = 0, crownsSaved = Promise.resolve();
if (G.mode === 'bot' && res === G.you && !G.lv.norate) {
cr = G.helps === 0 ? 3 : G.helps <= 3 ? 2 : 1;
if (!profile.crowns) profile.crowns = {};
if (cr > (profile.crowns[G.lv.id] || 0)) { profile.crowns[G.lv.id] = cr; crownsSaved = saveProfile(); }
}

var evId = (G.mode === 'bot' && G.lv && G.lv.event) ? G.lv.event : null;
if (evId && cr === 3 && !hasUnlock(evId) && !guest && VC.ok()) {
crownsSaved.then(function () { return VC.claimEvent(evId); }).then(function () {
  if (!profile.unlocks) profile.unlocks = [];
  if (profile.unlocks.indexOf(evId) < 0) profile.unlocks.push(evId);
  openEventReward(evId);
}).catch(function (e) { toast(VC.errText(e)); });
}
  if (G.mode === 'rated' && !guest && VC.ok()) {
    var sr = res === 'd' ? 'd' : (res === G.you ? 'w' : 'l');
    var ucis = G.hist.map(function (h) { return uciOf(h.m); }).join(' ');
    var gv = saveMatchRecord(res, reason, profile.elo, profile.elo, 0);
    lastSavedGame = gv;
    ec = { old: profile.elo, ne: profile.elo, delta: 0, g0: profile.games, pending: true };
    VC.submitBotGame(G.lv.id, sr, G.you, ucis).then(function (d) {
      ec = { old: d.old_elo, ne: d.new_elo, delta: d.delta, g0: d.games - 1 };
      profile.elo = d.new_elo; profile.games = d.games; profile.w = d.wins; profile.d = d.draws; profile.l = d.losses;
      if (gv) { gv.eloBefore = d.old_elo; gv.eloAfter = d.new_elo; gv.eloDelta = d.delta; saveHistoryAll(gv); }
      if (!$('s-result').hidden && lastRes) showResult(lastRes.res, lastRes.reason, ec, cr, gv);
    }).catch(function (ex) {
      ec = { err: VC.errText(ex) };
      if (!$('s-result').hidden && lastRes) showResult(lastRes.res, lastRes.reason, ec, cr, gv);
    });
    showResult(res, reason, ec, cr, gv);
    return;
  }
  var saved = saveMatchRecord(res, reason, profile ? profile.elo : 800, profile ? profile.elo : 800, 0);
  lastSavedGame = saved;
  showResult(res, reason, ec, cr, saved);
}

function showResult(res, reason, ec, cr, gv) {
  lastRes = { res: res, reason: reason, ec: ec, cr: cr, gv: gv };
  var you = G.you, me = G.mode !== 'friend', won = me && res === you, draw = res === 'd';
  $('resTitle').textContent = !me ? (draw ? 'Remis' : (res === 'w' ? 'Putih Menang' : 'Hitam Menang')) : (draw ? 'Remis' : won ? 'Anda Menang!' : 'Anda Kalah');
  $('resSub').textContent = REASON[reason] || '';
  var opp = you === 'w' ? 'b' : 'w';
  function box(s, label) {
    var av;
    if (me && s === you) av = '<span class="ltr">' + avInner(profile) + '</span>';
    else if (G.mode === 'online') av = G.oppAv ? '<img src="' + esc(G.oppAv) + '" alt="">' : '<span class="ltr">' + esc(initial(G.names[s])) + '</span>';
    else if (me) av = avatarSvg(G.lv);
    else av = '<svg class="res-pawn" viewBox="0 0 100 100"><use href="#p-p"/></svg>';
    return '<div class="res-pl"><div class="res-av' + (res === s ? ' win' : draw ? '' : ' lose') + '">' + av + '</div><div class="res-nm">' + esc(label) + '</div></div>';
  }
  $('resVs').innerHTML = box(you, G.names[you]) + '<div class="res-vt">vs.</div>' + box(opp, G.names[opp]);
  $('resNew').textContent = G.mode === 'online' ? 'Baru 10 mnt' : 'Lawan Baru';
  var rt = $('resRt');
  if (ec && ec.err) rt.innerHTML = '<p class="hint">' + esc(ec.err) + '</p>';
  else if (ec && ec.pending) rt.innerHTML = '<p class="hint">Menyimpan rating ke server…</p>';
  else if (ec) {
    var d = ec.delta;
    rt.innerHTML = '<svg class="tm" viewBox="0 0 48 48"><rect x="19" y="3" width="10" height="6" rx="2" fill="#6aa23a"/><circle cx="24" cy="27" r="17" fill="#81b64c"/><circle cx="24" cy="27" r="13" fill="#f4f2ee"/><path d="M24 27L21 16" stroke="#2f2d2a" stroke-width="3" stroke-linecap="round"/></svg>' +
      '<b>' + ec.ne + (ec.g0 + 1 < PROV ? '?' : '') + '<i class="' + (d >= 0 ? 'up' : 'dn') + '">' + (d >= 0 ? '+' : '') + d + '</i></b><p>Cepat</p>';
  } else if (cr) rt.innerHTML = '<div class="crwres">' + crownIcons(cr) + '</div><p class="hint">' + cr + ' mahkota' + (G.helps ? ' · ' + G.helps + ' batal langkah' : ' tanpa bantuan') + '</p>';
  else rt.innerHTML = '';
  var c = coachById(coachSelId);
  $('resCoachAv').innerHTML = '<img class="avsvg" src="' + coachImgUrl(c) + '" alt="' + esc(c.name) + '">';
  var line = draw ? 'draw' : won ? 'win' : 'lose';
  var english = { win: "You won! Great job. Let's review the game together.", lose: "No worries, this is a chance to learn. Let's review it together.", draw: "It's a draw! Let's see which moves could be better." };
  var indo = { win: 'Anda menang! Kerja bagus. Mari kita ulas permainannya bersama.', lose: 'Tidak apa-apa, ini kesempatan belajar! Ayo kita ulas bersama.', draw: 'Permainan berakhir imbang! Mari kita lihat langkah mana yang bisa ditingkatkan.' };
  endClip = nextClip(c.id, line);
  $('resCoachMsg').textContent = endClip ? endClip.text : (VOICED.indexOf(c.id) >= 0 ? english : indo)[line];
  var rv = $('resReview'), st = $('resSt');
  rv.hidden = !(gv && gv.moves && gv.moves.length);
  if (gv && gv.review) {
    var k = you === 'w' ? 'w' : 'b', ct = gv.review.counts[k];
    st.innerHTML = [['#5bc0be', '!', ct.great, 'Luar biasa'], ['#4e9f50', '★', ct.best, 'Terbaik'], ['#a0c850', '✓', ct.good, 'Bagus']].map(function (x) {
      return '<div><div class="rw"><span class="ci" style="background:' + x[0] + '">' + x[1] + '</span>' + x[2] + '</div><span class="lb" style="color:' + x[0] + '">' + x[3] + '</span></div>';
    }).join('');
    st.hidden = false;
  } else st.hidden = true;
  if ($('endDlg').hidden) {
    show('result');
    if (gv && gv.moves && gv.moves.length && G.mode !== 'friend' && endShownId !== gv.id) openEndDlg(gv, res, reason, c);
  }
  /* kalau dialog akhir terbuka, pelatih bersuara bicara lewat endTalk */
  if ($('endDlg').hidden || VOICED.indexOf(c.id) < 0) {
    if (endClip) playVoice(endClip.src); else speakLine(c, line);
  }
}
/* komentar AI di dialog akhir, dengan mulut bergerak */
function endTalk(g, res, reason, coach) {
  stopCoachGreeting();
  var el = $('edMsg'), box = $('edAv'), inst = null, loaded = false, reply = null, started = false, token = voiceSeq;
  var plain = el.textContent;
  function live() { return token === voiceSeq && endG === g && !$('endDlg').hidden; }
  function start() {
    if (started || !reply || !live()) return;
    if (inst && !loaded) return; /* tunggu karakternya siap */
    started = true;
    var src = reply.audioUrl || (reply.audio ? 'data:audio/mpeg;base64,' + reply.audio : '');
    el.textContent = reply.text || plain;
    if (src) playVoice(src);
    if (inst) runLipSync(Object.assign({}, coach, { say: el.textContent, msPerSound: coach.msPerSound || 1 }), inst, box);
  }
  el.innerHTML = '<span class="ticontainer"><span class="tiblock"><span class="tidot"></span><span class="tidot"></span><span class="tidot"></span></span></span>';

  if (coach.rive && CONFIG.rive.supported.indexOf(coach.id) >= 0 && window.rive && window.rive.Rive) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = 392;
    cv.style.width = cv.style.height = '100%';
    var fail = function () {
      inst = null;
      box.innerHTML = '<img class="avsvg" src="' + coachImgUrl(coach) + '" alt="' + esc(coach.name) + '">';
      start();
    };
    box.innerHTML = '';
    box.appendChild(cv);
    try {
      inst = activeRive = new window.rive.Rive({
        src: coachRivUrl(coach), canvas: cv, autoplay: false,
        onLoad: function () {
          if (activeRive !== inst) return;
          inst.resizeDrawingSurfaceToCanvas();
          showViseme(inst, 'X');
          loaded = true;
          start();
        },
        onLoadError: fail
      });
    } catch (e) { fail(); }
  }

  var result = res === 'd' ? 'draw' : res === g.you ? 'win' : 'lose';
  if (endClip) { reply = { text: endClip.text, audioUrl: endClip.src }; start(); return; }
  fetch('/api/coach/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ coach: coach.name, end: {
      result: result, reason: reason, color: g.you,
      moves: g.moves.slice(0, 8).map(function (m) { return m.san; })
    } }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(50000) : undefined
  }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) { reply = d; start(); })
    .catch(function (e) { console.warn('komentar akhir', e); reply = { text: plain }; start(); });
}
var endShownId = null, endG = null, endClip = null;
var EN = ["You won! Great job. Let's review the game together.", "No worries, this is a chance to learn. Let's review it together.", "It's a draw! Let's see which moves could be better."];
var COACH_END = {
  david: ['Hebat! Kamu bermain bagus. Yuk kita ulas bareng langkahnya.', 'Tenang, kalah itu bagian dari belajar. Ayo kita cari tahu sama-sama.', 'Imbang! Mari lihat langkah mana yang bisa lebih baik.', 'Ada taktik bagus di partai ini! Kamu makin jago, ayo ulas!'],
  vishy: ['Permainan yang tenang dan akurat. Mari kita tinjau pola taktiknya.', 'Tak apa. Setiap kekalahan menyimpan pelajaran. Kita periksa dengan tenang.', 'Seimbang. Mari kita lihat di mana keseimbangannya bisa kamu pecahkan.', 'Kamu melihat pola taktik yang indah. Mari kita pelajari lagi.'],
  anna: ['Seru! Kamu menang! Ayo kita lihat langkah terbaikmu!', 'Jangan sedih! Belajar catur itu seru, ayo kita latihan dari sini!', 'Seri! Yuk cari langkah yang bisa bikin kamu menang!', 'Wah, taktikmu keren banget! Ayo kita ulas!'],
  judit: ['Serangan yang bagus! Kamu menang. Ayo lihat taktik brilianmu.', 'Lawan lebih tajam kali ini. Tapi kamu bisa balas, ayo cari taktiknya.', 'Remis. Kita cari peluang menyerang yang terlewat.', 'Pengorbanan yang berani! Aku suka. Ayo ulas!'],
  tania: ['Kemenangan bagus! Mari kita analisis setiap langkahnya.', 'Kita analisis di mana posisimu mulai bergeser, lalu perbaiki.', 'Remis. Mari kita periksa apakah ada langkah yang lebih kuat.', 'Taktik yang presisi! Mari kita analisis kenapa itu berhasil.'],
  danny: ['Mantap! Kamu menang hari ini. Latihan rutinmu terbayar!', 'Besok kita coba lagi, ya. Latihan setiap hari pasti bikin kamu makin kuat.', 'Seri! Hasil yang baik. Yuk lihat apa yang bisa ditingkatkan.', 'Taktik yang bagus! Latihan harianmu mulai terlihat.'],
  ben: ['Kamu menang! Tuh kan, yang penting kita belajar dari tiap langkah.', 'Nggak apa-apa kalah, yang penting kita belajar dari tiap langkah.', 'Seri! Nggak ada yang kalah. Yuk lihat langkahnya bareng.', 'Wah, taktik yang pintar! Kamu belajar cepat.'],
  botez: ['Yay, menang! Kami senang! Yuk ulas bareng, santai tapi serius.', 'Aduh, nggak apa-apa! Namanya juga main. Kita ulas dengan santai ya.', 'Seri! Seru banget. Yuk lihat apa yang bisa dibuat lebih tajam.', 'Ooh, taktik cantik! Kami suka banget langkah itu!'],
  canty: ['Menang! Ayo kita periksa pembukaan dan kontrol pusat papanmu.', 'Kita lihat dulu pembukaannya, apakah pusat papan sudah kamu kuasai?', 'Remis. Mari cek apakah pembukaanmu bisa lebih baik.', 'Taktik bagus! Ayo kita lihat bagaimana pusat papan membantumu.'],
  dante: ['Kemenangan yang terencana! Mari kita lihat rencana jangka panjangmu.', 'Rencananya belum berjalan. Ayo kita susun strategi yang lebih baik.', 'Seri. Mari kita lihat rencana siapa yang lebih terarah.', 'Taktik yang cerdas di tengah rencana besar! Ayo ulas.'],
  mae: ['Bagus sekali! Dasar-dasarmu makin kuat. Yuk ulas bareng.', 'Tidak apa-apa. Kita perkuat dasarnya pelan-pelan, ya.', 'Seri! Kamu makin percaya diri. Yuk lihat apa yang bisa diperbaiki.', 'Kamu menemukan taktik hebat! Kepercayaan dirimu bertambah.'],
  nadia: ['Kemenangan solid! Mari kita periksa taktik dan pertahananmu.', 'Kita periksa di mana pertahananmu bolong, lalu kuatkan.', 'Remis yang solid. Ayo lihat taktik yang terlewat.', 'Taktik yang rapi! Pertahananmu juga kuat, ayo ulas.'],
  magnus: [EN[0], EN[1], EN[2], EN[0]],
  hikaru: [EN[0], EN[1], EN[2], EN[0]],
  mittens: [EN[0], EN[1], EN[2], EN[0]],
  levy: [EN[0], EN[1], EN[2], EN[0]]
};
var END_WHY = {
  mat: ['dengan skakmat', 'karena skakmat'],
  waktu: ['karena lawan kehabisan waktu', 'karena waktumu habis'],
  menyerah: ['karena lawan menyerah', 'karena kamu menyerah']
};
function fillEndStats(g, c, kind) {
  var ct = g.review.counts[g.you === 'w' ? 'w' : 'b'];
  $('edSt').innerHTML = ['brilliant', 'great', 'best'].map(function (id) {
    var ci = CAT_INFO.filter(function (x) { return x[0] === id; })[0];
    return '<div class="it"><div class="rw" style="color:' + ci[2] + '"><span class="ci" style="background:' + ci[2] + '">' + ci[3] + '</span>' + ct[id] + '</div>' +
      '<span class="lb" style="color:' + ci[2] + '">' + ci[1] + '</span></div>';
  }).join('');
  $('edReview').disabled = false; $('edRevTxt').textContent = 'Ulasan Permainan';
  if (VOICED.indexOf(c.id) < 0 && kind === 'win' && (ct.brilliant || ct.great)) $('edMsg').textContent = (COACH_END[c.id] || COACH_END.david)[3];
}
function openEndDlg(g, res, reason, c) {
  endShownId = g.id; endG = g;
  var draw = res === 'd', won = !draw && res === g.you, kind = draw ? 'draw' : won ? 'win' : 'lose';
  var w = END_WHY[reason];
  $('edT').textContent = draw ? 'Remis dengan ' + g.oppName : won ? 'Kamu Mengalahkan ' + g.oppName + '!' : 'Kamu Kalah dari ' + g.oppName;
  $('edS').textContent = w ? w[won ? 0 : 1] : (REASON[reason] || '');
  var L = COACH_END[c.id] || COACH_END.david;
  $('edAv').innerHTML = '<img class="avsvg" src="' + coachImgUrl(c) + '" alt="' + esc(c.name) + '">';
  $('edMsg').textContent = kind === 'win' ? L[0] : kind === 'lose' ? L[1] : L[2];
  $('edNew').textContent = $('resNew').textContent;
  if (g.review && g.review.v === 2) fillEndStats(g, c, kind);
  else {
    $('edSt').innerHTML = '<div class="edc-wait"><p id="scanTxt">Menganalisis permainan…</p><div class="scan-bar"><i id="scanBar"></i></div></div>';
    $('edReview').disabled = true; $('edRevTxt').textContent = 'Menganalisis…';
    runAnalysis(g, function (r) {
      if (endG !== g || $('endDlg').hidden) return;
      if (r) fillEndStats(g, c, kind);
      else { $('edSt').innerHTML = '<p class="hint ctr">Analisis gagal.</p>'; $('edReview').disabled = false; $('edRevTxt').textContent = 'Ulasan Permainan'; }
    }, true);
  }
  $('s-game').hidden = false;
  $('s-result').classList.add('endhold');
  $('endDlg').hidden = false;
  if (VOICED.indexOf(c.id) >= 0) endTalk(g, res, reason, c);
}
function closeEndDlg() {
  stopCoachGreeting();
  $('endDlg').hidden = true; $('s-game').hidden = true; $('s-result').classList.remove('endhold');
}
$('edX').onclick = $('endBack').onclick = closeEndDlg;
$('edShare').onclick = function () { $('resShare').onclick(); };
$('edAgain').onclick = function () { closeEndDlg(); $('resAgain').onclick(); };
$('edNew').onclick = function () { closeEndDlg(); $('resNew').onclick(); };
$('edReview').onclick = function () { var g = endG; closeEndDlg(); if (g) openReview(g); };

$('resClose').onclick = function () { show('home'); };
$('resAgain').onclick = function () {
  if (G.mode === 'online') { pvpSearch(); return; }
  if (G.mode === 'rated') startRated();
  else if (G.mode === 'bot') startGame({ mode: 'bot', lv: G.lv, you: G.you === 'w' ? 'b' : 'w' });
  else startGame({ mode: 'friend' });
};
$('resNew').onclick = function () { if (G.mode === 'online') pvpSearch(); else if (G.mode === 'bot') show('bot'); else show('new'); };
$('resShare').onclick = function () {
  var txt = pgnText(lastRes ? lastRes.res : 'd');
  if (navigator.share) navigator.share({ text: txt }).catch(function () {});
  else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast('PGN disalin.'); }, function () { toast('Gagal menyalin.'); });
  else toast('Fitur berbagi tidak didukung browser ini.');
};
$('resReview').onclick = function () { if (lastSavedGame) openReview(lastSavedGame); };

