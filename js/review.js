'use strict';
function openReview(g) {
  curReviewGame = g;
  if (!g.shared && !g.sid) { g.sid = newSid(); saveHistoryAll(g); } // partai lama belum punya tautan
  function maybePlayBrilliant(game) {
    if (!game || !game.review || brilliantPlayedIds[game.id]) return;
    var myKey = game.you === 'w' ? 'w' : 'b';
    if (game.review.counts[myKey] && game.review.counts[myKey].brilliant > 0) {
      brilliantPlayedIds[game.id] = true;
      playSfx('brilliant');
    }
  }
  function open(game) {
    renderReview(game); show('review'); maybePlayBrilliant(game);
  }
  if (!g.review || g.review.v !== 2) runAnalysis(g, open);
  else open(g);
}

function renderEvalGraph(evals) {
  var w = 480, h = 74, mid = h / 2;
  if (!evals || evals.length < 2) return '';
  var pts = ['0,' + mid];
  for (var i = 0; i < evals.length; i++) {
    var x = (i / (evals.length - 1)) * w;
    var clamped = Math.max(-700, Math.min(700, evals[i]));
    var y = mid - (clamped / 700) * (mid - 4);
    pts.push(x.toFixed(1) + ',' + y.toFixed(1));
  }
  pts.push(w + ',' + mid);
  return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
    '<line x1="0" y1="' + mid + '" x2="' + w + '" y2="' + mid + '" stroke="#5a5750" stroke-width="1"/>' +
    '<polygon points="' + pts.join(' ') + '" fill="#f2f1ed"/>' +
    '</svg>';
}

function renderReview(g) {
  var r = g.review;
  $('rvGraph').innerHTML = renderEvalGraph(r.evals);
  var myName = g.you === 'w' ? g.myName : g.oppName;
  var blName = g.you === 'b' ? g.myName : g.oppName;
  var wAv = g.you === 'w' ? (g.myAv ? '<img src="' + esc(g.myAv) + '">' : esc(initial(g.myName))) : oppAvHtml(g);
  var bAv = g.you === 'b' ? (g.myAv ? '<img src="' + esc(g.myAv) + '">' : esc(initial(g.myName))) : oppAvHtml(g);
  var wWin = g.res === 'w', bWin = g.res === 'b';

  var rowsHtml = CAT_INFO.map(function (c) {
    var key = c[0], label = c[1], color = c[2], sym = c[3];
    return '<div class="rv-row">' +
      '<span class="rn">' + label + '</span>' +
      '<span class="rc" style="color:' + (r.counts.w[key] ? color : 'var(--ink-3)') + '">' + r.counts.w[key] + '</span>' +
      '<span class="rv-ic" style="background:' + color + '">' + sym + '</span>' +
      '<span class="rc" style="color:' + (r.counts.b[key] ? color : 'var(--ink-3)') + '">' + r.counts.b[key] + '</span>' +
      '</div>';
  }).join('');

  var phaseRow = function (lbl, k) {
    var pv = r.phase[k];
    return '<div class="rv-adv-row"><span class="l">' + lbl + '</span><span></span><span class="r">' + pv.w + '% · ' + pv.b + '%</span></div>';
  };

  $('rvBody').innerHTML =
    '<div class="rv-players">' +
      '<span class="rv-pl-lbl">Pemain</span>' +
      '<div class="rv-p"><div class="rv-pav ' + (wWin ? 'win' : 'lose') + '">' + wAv + '</div><b>' + esc(myName) + '</b></div>' +
      '<div class="rv-p"><div class="rv-pav ' + (bWin ? 'win' : 'lose') + '">' + bAv + '</div><b>' + esc(blName) + '</b></div>' +
    '</div>' +
    '<div class="rv-acc-row">' +
      '<span class="rv-pl-lbl">Akurasi</span>' +
      '<div class="rv-acc w">' + r.acc.w + '</div>' +
      '<div class="rv-acc b">' + r.acc.b + '</div>' +
    '</div>' +
    '<div class="rv-table">' + rowsHtml + '</div>' +
    '<div class="rv-rating-row">' +
      '<span class="rv-pl-lbl">Estimasi Rating</span>' +
      '<div class="rv-acc w">' + r.est.w + '</div>' +
      '<div class="rv-acc b">' + r.est.b + '</div>' +
    '</div>' +
    '<div class="rv-adv"><h4>Fase Permainan</h4>' +
      phaseRow('Pembukaan', 'open') +
      phaseRow('Babak Tengah', 'mid') +
      phaseRow('Babak Akhir', 'end') +
    '</div>';
}
$('rvBack').onclick = function () {
  /* admin kembali ke profil pemain yang sedang diperiksa */
  if (curReviewGame && curReviewGame.shared && pfView) { pfPush(pfView.name); show('profile'); }
  else show('home');
};
$('rvNew').onclick = function () { show('new'); };
$('rvShare').onclick = function () {
  var g = curReviewGame;
  if (!g) return;
  /* tamu tidak tersimpan di server, jadi yang disalin notasinya */
  var link = g.sid && (g.shared || !guest) ? location.origin + '/review/' + g.sid : '';
  var text = link || g.moves.map(function (m, i) { return (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m.san; }).join(' ');
  function fail() { toast(link || 'Gagal menyalin.'); }
  if (!navigator.clipboard) { fail(); return; }
  navigator.clipboard.writeText(text).then(function () { toast(link ? 'Tautan disalin (khusus kamu & admin).' : 'Notasi disalin!'); }, fail);
};
$('rvStartBtn').onclick = function () {
  if (!curReviewGame) return;
  rpIdx = 0;
  renderRevPlay();
  show('revplay');
};

function revPositions(g) {
  var pos = fromFEN(START_FEN), arr = [pos], i, legal, m;
  for (i = 0; i < g.moves.length; i++) {
    legal = legalMoves(pos);
    m = legal.filter(function (x) { return uciOf(x) === g.moves[i].uci; })[0];
    if (!m) break;
    pos = makeMove(pos, m);
    arr.push(pos);
  }
  return arr;
}
var PID = { p:'pion', n:'kuda', b:'gajah', r:'benteng', q:'menteri', k:'raja' };
$('rpBack').onclick = function () { stopCoachGreeting(); show('review'); };
var renderRevPlay;
var IC = { best: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.8 6.4 20l1.3-6.2L3 9.5l6.3-.7z' };
(function () {
  var NAMA = PID, mode = '', seen = '';

  var sec = $('s-revplay');
  [].slice.call(sec.children).forEach(function (c) { if (c.tagName !== 'HEADER') sec.removeChild(c); });
  sec.querySelector('.ttl b').textContent = 'Ulasan Permainan';
  sec.insertAdjacentHTML('beforeend',
    '<div class="cr-top"><img id="crAv" alt="Pelatih"><div class="cr-say" id="crSay" aria-live="polite"></div></div>' +
    '<div class="cr-mid"><div class="cr-eval"><i id="crEval"></i></div><div class="board" id="rpBoard"></div></div>' +
    '<div class="cr-nav"><button id="rpPrev" aria-label="Sebelumnya">‹</button><div class="moves" id="rpMoves"></div><button id="crFwd" aria-label="Berikutnya">›</button></div>' +
    '<div class="cr-bar"><button id="crWhy"><svg viewBox="0 0 24 24"><path d="M9 21h6v-2H9zM12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>Jelaskan</button>' +
    '<button id="crBest"><svg viewBox="0 0 24 24"><path d="' + IC.best + '"/></svg>Terbaik</button>' +
    '<button class="btn" id="rpNext">Selanjutnya</button></div>');

  function find(pos, san) {
    var L = legalMoves(pos);
    return L.filter(function (m) { return toSAN(pos, m, L) === san; })[0];
  }
  function arrow(m, color, flip) {
    function pt(s) { var x = s & 7, y = s >> 3; return [(flip ? 7 - x : x) + .5, (flip ? 7 - y : y) + .5]; }
    var a = pt(m.from), z = pt(m.to), dx = Math.abs(z[0] - a[0]), dy = Math.abs(z[1] - a[1]), pts = [a];
    if (dx * dy === 2) pts.push(dx > dy ? [z[0], a[1]] : [a[0], z[1]]);
    var p = pts[pts.length - 1], len = Math.hypot(z[0] - p[0], z[1] - p[1]);
    var ux = (z[0] - p[0]) / len, uy = (z[1] - p[1]) / len, bx = z[0] - ux * .42, by = z[1] - uy * .42;
    pts.push([bx, by]);
    return '<g opacity=".85" fill="' + color + '"><polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color + '" stroke-width=".2"/><polygon points="' +
      [z, [bx - uy * .3, by + ux * .3], [bx + uy * .3, by - ux * .3]].join(' ') + '"/></g>';
  }
  function threats(pos, sq, side) {
    var opp = side === 'w' ? 'b' : 'w', b = pos.board, me = VAL[b[sq].toLowerCase()];
    return genPseudo({ board: b, turn: side, castle: pos.castle, ep: -1 }).filter(function (m) {
      return m.from === sq && m.cap && m.cap.toLowerCase() !== 'k' && (VAL[m.cap.toLowerCase()] > me || !isAtt(b, m.to, opp));
    });
  }

  /* teks coach dibuat di perangkat, tanpa AI */
  var EN_PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  var EN_CAT = {
    brilliant: 'A brilliant move!', great: 'A great move!', best: 'That is the best move.', excellent: 'Excellent move.',
    good: 'A good move.', book: 'This is a book move.', inaccuracy: 'That is an inaccuracy.', mistake: 'That is a mistake.',
    miss: 'A chance was missed.', blunder: 'That is a blunder.'
  };
  function coachText(f, noCat) {
    if (f.mode === 'best') return 'The best choice here was ' + f.best + ', shown by the green arrow.';
    var bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].indexOf(f.cat) >= 0;
    var t = (f.player === 'me' ? 'You' : 'Your opponent') + ' played ' + f.san + '. ';
    if (f.mate) return t + 'Checkmate!';
    if (!noCat) t += EN_CAT[f.cat] || '';
    if (f.cap) t += ' It captures the ' + EN_PIECE[f.cap] + '.';
    if (f.check) t += ' Check!';
    if (f.threat) t += ' It threatens the ' + EN_PIECE[f.threat.piece] + ' on ' + f.threat.square + '.';
    if (bad && f.best !== f.san) t += ' Better was ' + f.best + '.';
    if (f.reply && (bad || f.mode === 'why')) t += ' The strongest reply is ' + f.reply + '.';
    return t;
  }
  /* ubah notasi menjadi kata-kata supaya enak dibacakan */
  function spoken(t) {
    return t.replace(/O-O-O/g, 'castles queenside').replace(/O-O/g, 'castles kingside')
      .replace(/\b([KQRBN])?([a-h]?[1-8]?)(x)?([a-h][1-8])(=[QRBN])?[+#]?/g, function (m, p, from, x, to, promo) {
        if (!p && !x && !promo && !/[+#]$/.test(m)) return m;
        return (p ? EN_PIECE[p.toLowerCase()] : 'pawn') + (x ? ' takes ' : ' to ') + to +
          (promo ? ', promoting to ' + EN_PIECE[promo.charAt(1).toLowerCase()] : '');
      });
  }
  /* teks dan suara AI dibuat saat langkahnya dibuka; hanya di-cache di memori */
  var lines = {}, audios = {};
  var TYPING = '<span class="ticontainer" role="status" aria-label="Pelatih sedang mengetik"><span class="tiblock">' +
    '<span class="tidot"></span><span class="tidot"></span><span class="tidot"></span></span></span>';
  function srcOf(d) { return d.audioUrl || (d.audio ? 'data:audio/mpeg;base64,' + d.audio : ''); }
  /* simpanan di browser: teks di localStorage, suara di Cache Storage
     (suara terlalu besar untuk localStorage yang cuma sekitar 5 MB) */
  var STORE = 'vichess.coach.v1', MAX_LINES = 500;
  function readStore() { try { return JSON.parse(lsGet(STORE)) || {}; } catch (e) { return {}; } }
  function saveLine(k, d) {
    var all = readStore();
    all[k] = d;
    Object.keys(all).slice(0, -MAX_LINES).forEach(function (old) { delete all[old]; });
    try { lsSet(STORE, JSON.stringify(all)); } catch (e) {}
  }
  function audioKey(k) { return '/coach-voice/' + encodeURIComponent(k); }
  function loadAudio(k) {
    if (!window.caches) return Promise.resolve('');
    return caches.open(STORE).then(function (c) { return c.match(audioKey(k)); })
      .then(function (r) { return r ? r.blob().then(function (b) { return URL.createObjectURL(b); }) : ''; })
      .catch(function () { return ''; });
  }
  function saveAudio(k, src) {
    if (!window.caches || !src) return;
    fetch(src).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return caches.open(STORE).then(function (c) { return c.put(audioKey(k), r); });
    }).catch(function (e) { console.warn('simpan suara', e); });
  }

  function speak(g, coach, text, key, facts) {
    /* kunci dari isi fakta, jadi posisi yang sama di permainan lain ikut instan */
    var el = $('crText'), k = coach.id + '|' + JSON.stringify(facts), h = hushes;
    function live() { return seen === key && !$('s-revplay').hidden && el.isConnected; }
    var stored = readStore()[k];
    if (stored) lines[k] = lines[k] || Promise.resolve(stored);
    if (stored) el.textContent = stored.text;
    else el.innerHTML = TYPING; /* AI sedang memikirkan teks */
    if (!lines[k]) {
      lines[k] = apiCoach({ coach: coach.name, facts: facts }).then(function (d) {
        /* teks cadangan (AI gagal) tidak disimpan supaya dicoba lagi nanti */
        if (d.text && !d.fallback) saveLine(k, { text: d.text, key: d.key });
        if (!d.fallback) saveAudio(k, srcOf(d));
        return d;
      });
      lines[k].catch(function () { delete lines[k]; });
    }
    lines[k].then(function (d) {
      var said = d.text || text;
      if (!live()) return;
      el.textContent = said;
      if (isMuted) return;
      function play(s) {
        if (!s || !live() || isMuted || h !== hushes) return;
        playVoice(s);
        talk(said);
      }
      return loadAudio(k).then(function (local) {
        var src = local || srcOf(d);
        if (src || !d.key) { play(src); return; }
        if (!live()) return;
        el.insertAdjacentHTML('beforeend', ' ' + TYPING); /* AI sedang membuat audio */
        if (!audios[k]) {
          audios[k] = apiCoach({ coach: coach.name, say: true, key: d.key }).then(function (a) {
            if (!d.fallback) saveAudio(k, srcOf(a));
            return srcOf(a);
          });
          audios[k].catch(function () { delete audios[k]; });
        }
        return audios[k].then(function (s) {
          if (!live()) return;
          el.textContent = said;
          play(s);
        });
      });
    }).catch(function (e) {
      console.warn('coach', e);
      if (!live()) return;
      var t = el.querySelector('.ticontainer');
      if (t) t.remove();
      if (!el.textContent.trim()) el.textContent = text;
    });
  }

  /* karakter di review: diam, hanya mulut yang bergerak (tanpa animasi sapaan) */
  var face = null, faceId = '', mood = [];
  function hush() {
    lipToken++;
    clearTimeout(lipTimer);
    if (face) showViseme(face, 'X');
  }
  function talk(text) {
    var inst = face, a = activeVo;
    if (!inst || !a) return;
    var seq = textToVisemes(spoken(text)), words = seq.filter(function (x) { return x.v !== 'X'; });
    var token = ++lipToken, shown = 'X', changed = 0;
    lipPrev = null; lipFake = null;
    lipReuse = (inst.animationNames || []).filter(function (n) { return /mouth|talk|speak|lip|mimic|speech/i.test(n) && !/^viseme/i.test(n); });
    (function step() {
      if (token !== lipToken || face !== inst) return;
      if (a !== activeVo || a.ended || $('s-revplay').hidden) { showViseme(inst, 'X'); return; }
      var v = 'X', t = a.currentTime, now = Date.now(), env = voiceEnvelope(a.src);
      if (!a.paused && t > 0 && env !== 'wait') {
        if (env) {
          var i = Math.floor(t / LIP_FRAME);
          if (env.cum[i] > (env.cum[i - 1] || 0)) v = pickViseme(words, (env.cum[i] - 0.5) / env.total);
        } else if (isFinite(a.duration) && a.duration) v = pickViseme(seq, t / a.duration);
      }
      if (v !== shown && now - changed >= 90) { showViseme(inst, v); shown = v; changed = now; }
      lipTimer = setTimeout(step, 30);
    })();
  }
  function reviewFace(coach) {
    var img = $('crAv'), ok = coach.rive && CONFIG.rive.supported.indexOf(coach.id) >= 0;
    if (faceId === (ok ? coach.id : '')) return;
    if (face) { face.destroy(); face = null; }
    var old = $('crFace');
    if (old) old.remove();
    img.hidden = false;
    faceId = ok ? coach.id : '';
    if (!ok) return;
    var box = document.createElement('div'), cv = document.createElement('canvas');
    box.id = 'crFace'; box.hidden = true;
    cv.width = cv.height = 392;
    box.appendChild(cv);
    img.parentNode.insertBefore(box, img);
    fetch(coachReviewRivUrl(coach))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(function (bytes) { return coachFace(cv, bytes); })
      .then(function (f) {
        if (!box.parentNode) { f.destroy(); return; }
        img.hidden = true; box.hidden = false;
        face = { mixer: f.mix, destroy: f.destroy };
        /* mood kosong di layar awal: cukup idle */
        if (f.mix) f.mix.react(mood[0], mood[1]);
        if (activeVo && !activeVo.ended) talk($('crText').textContent);
      })
      .catch(function (e) { console.warn('[Lip] review', e); if (box.parentNode) { box.remove(); faceId = ''; } });
  }

  function factsFor(g, ps, n, md) {
    var st = g.review.steps[n - 1], next = g.review.steps[n], u = g.moves[n - 1].uci;
    var m = legalMoves(ps[n - 1]).filter(function (x) { return uciOf(x) === u; })[0];
    var mate = st.san.indexOf('#') >= 0, th = mate ? [] : threats(ps[n], m.to, st.side);
    return {
      player: st.side === g.you ? 'me' : 'opponent', mode: md,
      san: st.san, cat: st.cat, best: st.bestSan, reply: next ? next.bestSan : '',
      mate: mate, check: st.san.indexOf('+') >= 0,
      piece: m.piece.toLowerCase(), to: sqn(m.to), cap: m.cap ? m.cap.toLowerCase() : '',
      threat: th[0] ? { piece: th[0].cap.toLowerCase(), square: sqn(th[0].to) } : null
    };
  }

  renderRevPlay = function () {
    var g = curReviewGame;
    if (!g || !g.review) return;
    var ps = revPositions(g), max = ps.length - 1;
    rpIdx = Math.max(0, Math.min(max, rpIdx));
    var id = g.id + ':' + rpIdx;
    // layar baru dibuka atau pindah langkah: percobaan dibuang
    if ($('s-revplay').hidden || id !== triAt) { tri = []; sel = -1; triAt = id; }
    $('crWhy').disabled = !!tri.length;
    if (tri.length) { renderTry(g, ps, id); return; }
    var fresh = seen.indexOf(id + ':') !== 0;
    if (fresh) mode = '';
    var key = seen = id + ':' + mode;

    var flip = g.you === 'b', st = rpIdx ? g.review.steps[rpIdx - 1] : null, next = g.review.steps[rpIdx];
    var view = ps[rpIdx], shown = null, ci = null, arr = '', title = 'Siap diulas?', text = 'Tekan Selanjutnya, kita bahas langkah demi langkah. Bidaknya juga bisa kamu gerakkan untuk coba langkah lain.', facts = '';

    if (st) {
      var prev = ps[rpIdx - 1], u = g.moves[rpIdx - 1].uci;
      var m = legalMoves(prev).filter(function (x) { return uciOf(x) === u; })[0];
      var reply = next ? find(view, next.bestSan) : null;
      var who = g.shared ? (st.side === g.you ? g.myName : g.oppName) : (st.side === g.you ? 'Kamu' : 'Lawan'), bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].indexOf(st.cat) >= 0;
      var mate = st.san.indexOf('#') >= 0, th = mate ? [] : threats(view, m.to, st.side);
      ci = CAT_INFO.filter(function (c) { return c[0] === st.cat; })[0];
      shown = m;
      if (fresh && (st.cat === 'blunder' || st.cat === 'brilliant')) playSfx(st.cat);
      title = st.san + ': ' + ci[1];
      text = who + ' memainkan ' + NAMA[m.piece.toLowerCase()] + ' ke ' + sqn(m.to) + '.' +
        (m.cap ? ' Memakan ' + NAMA[m.cap.toLowerCase()] + '.' : '') +
        (th[0] ? ' Mengancam ' + NAMA[th[0].cap.toLowerCase()] + ' di ' + sqn(th[0].to) + '.' : '') +
        (mate ? ' Skakmat!' : st.san.indexOf('+') >= 0 ? ' Skak!' : '') +
        (bad ? ' Lebih baik ' + st.bestSan + '.' : '');

      if (mode === 'best') {
        var bm = find(prev, st.bestSan);
        view = prev; shown = null;
        if (bm) arr = arrow(bm, '#5fae2f', flip);
        text = 'Pilihan terbaik di posisi ini: ' + st.bestSan + ' (panah hijau).';
      } else if (reply && (mode === 'why' || bad)) {
        arr = arrow(reply, bad ? '#e0493e' : '#2f86e0', flip);
        text += ' Balasan terkuat: ' + next.bestSan + '.';
      } else th.forEach(function (t) { arr += arrow(t, '#f5a623', flip); });

      facts = factsFor(g, ps, rpIdx, mode);
    }

    paintBoard(view, flip, shown, ci, arr);

    var ev = g.review.evals[rpIdx] || 0, coach = coachById(coachSelId);
    var evt = Math.abs(ev) > 29000 ? 'Mat' : (ev > 0 ? '+' : '') + (ev / 100).toFixed(2);
    $('crAv').src = coachImgUrl(coach);
    reviewFace(coach);
    if (VOICED.indexOf(coach.id) >= 0) text = facts ? coachText(facts) : "Ready? Tap Selanjutnya and we'll go through it move by move.";
    /* klip siap pakai: urutannya mengikuti langkah, jadi mundur-maju tetap sama */
    /* yang tampil hanya kalimat yang memang ada rekamannya */
    var clip = null;
    if (facts && voiceClip(coach.id, facts.cat, 0)) {
      var side = g.review.steps[rpIdx - 1].side;
      var n = g.review.steps.slice(0, rpIdx - 1).filter(function (s) { return s.side === side && s.cat === facts.cat; }).length;
      clip = facts.player === 'me' ? voiceClip(coach.id, facts.cat, n) : oppClip(coach.id, facts.cat, n);
    } else if (!facts) clip = voiceClip(coach.id, 'greet', 0);
    if (clip) text = clip.text;
    $('crSay').innerHTML = '<div class="cr-t">' + (ci ? '<span class="rv-ic" style="background:' + ci[2] + '">' + ci[3] + '</span>' : '') +
      '<span>' + esc(title) + '</span><em>' + evt + '</em></div><p id="crText">' + esc(text) + '</p>';
    paintEval(ev, flip);
    $('rpSub').textContent = rpIdx + ' / ' + max;
    $('rpNext').textContent = rpIdx === max ? 'Selesai' : 'Selanjutnya';
    $('crWhy').classList.toggle('on', mode === 'why');
    $('crBest').classList.toggle('on', mode === 'best');

    var list = $('rpMoves');
    list.innerHTML = g.moves.map(function (mv, i) {
      /* tiap langkah langsung diberi ikon dan warna penilaiannya */
      var step = g.review.steps[i], on = i === rpIdx - 1;
      var c = step && CAT_INFO.filter(function (x) { return x[0] === step.cat; })[0];
      return (i % 2 ? '' : '<span class="mn">' + (i / 2 + 1) + '.</span>') +
        '<button class="mv' + (on ? ' cur' : '') + '" data-i="' + (i + 1) + '" title="' + (c ? c[1] : '') + '"' +
        (c && !on ? ' style="color:' + c[2] + '"' : '') + '>' +
        (c ? '<i style="display:inline-block;width:20px;height:20px;margin-right:5px;vertical-align:-4px;pointer-events:none">' + c[3] + '</i>' : '') +
        esc(mv.san) + '</button>';
    }).join('');
    var cur = list.querySelector('.cur');
    if (cur) list.scrollLeft += cur.getBoundingClientRect().left - list.getBoundingClientRect().left - list.clientWidth / 2;
    hush();
    stopCoachGreeting();
    if (mode === '') {
      mood = facts ? [facts.cat, facts.player === 'me'] : [];
      if (face && face.mixer) face.mixer.react(mood[0], mood[1]);
    }
    if (clip) { if (!isMuted && mode === '') { playVoice(clip.src); talk(clip.text); } }
    else if (facts && !isMuted && VOICED.indexOf(coach.id) >= 0) speak(g, coach, text, key, facts);
  };

  /* ---- coba langkah sendiri di papan ulasan: tap atau seret, mouse maupun layar sentuh ---- */
  var tri = [], triAt = '', sel = -1, grab = null, tried = {}, asked = {}, cue = '', aim = -1, lastTry = '', painted = null, hushes = 0, board = $('rpBoard'), view = null;

  function paintBoard(pos, flip, shown, ci, arr) {
    var h = '', row, col, x, y, s, cls, badge, p, targets = {}, own = {};
    view = pos; painted = [pos, flip, shown, ci, arr];
    legalMoves(pos).forEach(function (m) {
      own[m.from] = 1;
      if (m.from === sel) targets[m.to] = m.cap ? ' t hp' : ' t';
    });
    for (row = 0; row < 8; row++) for (col = 0; col < 8; col++) {
      x = flip ? 7 - col : col; y = flip ? 7 - row : row; s = y * 8 + x; p = pos.board[s];
      cls = 'sq ' + (((x + y) & 1) ? 'd' : 'l') + (own[s] ? ' can' : '') + (s === sel ? ' sel' : '') + (targets[s] || ''); badge = '';
      if (shown && (s === shown.from || s === shown.to)) cls += ' lm';
      if (shown && ci && s === shown.to) {
        cls += ' hasb';
        badge = '<span class="bdg' + (col === 7 ? ' lf' : '') + (row === 0 ? ' tp' : '') + '" style="background:' + ci[2] + '">' + ci[3] + '</span>';
      }
      h += '<div class="' + cls + '" data-s="' + s + '">' +
        (col === 0 ? '<span class="co r">' + (8 - y) + '</span>' : '') +
        (row === 7 ? '<span class="co f">' + FILES[x] + '</span>' : '') +
        (p ? pcSvg(p) : '') + badge + '</div>';
    }
    board.innerHTML = h + '<svg class="cr-arr" viewBox="0 0 8 8">' + arr + '</svg>';
    applyLook();
    applyBoardImg(board, pick(BOARDS, S.board), flip);
  }
  /* memilih bidak cukup menggambar ulang papan: teks, suara, dan ekspresi pelatih tidak disentuh */
  function repaint() { if (painted) paintBoard.apply(null, painted); }
  /* bidak sedang digerakkan: pelatih diam sampai bidaknya benar-benar dipindah (batal = tetap diam) */
  function silence() {
    hushes++; cue = '';
    hush(); stopCoachGreeting();
    if (activeVo) activeVo.pause();
  }
  function paintEval(cp, flip) {
    var bar = $('crEval').style;
    bar.height = Math.max(2, Math.min(98, winProb(cp))) + '%';
    bar.top = flip ? '0' : 'auto'; bar.bottom = flip ? 'auto' : '0';
  }
  function byUci(pos, u) { return legalMoves(pos).filter(function (m) { return uciOf(m) === u; })[0]; }
  /* nilai satu posisi percobaan dengan Stockfish, cadangannya mesin lokal */
  function evaluate(key, pos, list) {
    if (tried[key] || asked[key]) return;
    if (!legalMoves(pos).length) { tried[key] = { cp: inCheck(pos) ? -30000 : 0, best: '' }; return; }
    asked[key] = true;
    (SF.state === 'ready' && SF.w ? Promise.resolve() : sfLoad()).then(function () { return sfEval(list, 400); })
      .catch(function () { return localEval(pos); })
      .then(function (r) {
        tried[key] = r; delete asked[key];
        if (tri.length && !$('s-revplay').hidden) renderRevPlay();
      });
  }
  function renderTry(g, ps, id) {
    var flip = g.you === 'b', pos = [ps[rpIdx]], moves = [], sans = [], text = '';
    var uci = g.moves.slice(0, rpIdx).map(function (x) { return x.uci; });
    tri.forEach(function (u, i) {
      var from = pos[i], L = legalMoves(from), m = L.filter(function (x) { return uciOf(x) === u; })[0], ply = rpIdx + i;
      moves.push(m); sans.push(toSAN(from, m, L));
      text += (ply % 2 ? (i ? '' : ((ply + 1) / 2) + '... ') : (ply / 2 + 1) + '. ') + sans[i] + ' ';
      pos.push(makeMove(from, m));
    });
    var n = tri.length, last = moves[n - 1], now = pos[n], prev = pos[n - 1];
    var k0 = uci.concat(tri.slice(0, n - 1)).join(' '), k1 = uci.concat(tri).join(' ');
    evaluate(k0, prev, uci.concat(tri.slice(0, n - 1)));
    evaluate(k1, now, uci.concat(tri));
    var before = tried[k0], after = tried[k1], over = !legalMoves(now).length;
    var j = before && after ? judgeMove(last, now, rpIdx + n - 1, before, after, 0) : null;
    var ci = j && CAT_INFO.filter(function (c) { return c[0] === j.cat; })[0];
    var bad = !!j && ['inaccuracy', 'mistake', 'miss', 'blunder'].indexOf(j.cat) >= 0;
    var cp = after ? (now.turn === 'w' ? after.cp : -after.cp) : null;
    if (over) cp = inCheck(now) ? (now.turn === 'w' ? -30000 : 30000) : 0;

    var coach = coachById(coachSelId), voiced = VOICED.indexOf(coach.id) >= 0, clip = null, mine = prev.turn === g.you;
    if (j && voiced) {
      var nth = g.review.steps.slice(0, rpIdx).filter(function (st) { return st.side === prev.turn && st.cat === j.cat; }).length + n - 1;
      clip = mine ? voiceClip(coach.id, j.cat, nth) : oppClip(coach.id, j.cat, nth);
    }
    var line = 'Coba: ' + text.trim() + '.', arr = '';
    if (over) line += inCheck(now) ? ' Skakmat!' : ' Pat, remis.';
    if (bad) { var bm = byUci(prev, before.best); if (bm) line += ' Lebih baik ' + toSAN(prev, bm, legalMoves(prev)) + '.'; }
    if (after && !over && (bad || mode === 'best')) {
      var rm = byUci(now, after.best);
      if (rm) { arr = arrow(rm, bad ? '#e0493e' : '#2f86e0', flip); line += ' Balasan terkuat: ' + toSAN(now, rm, legalMoves(now)) + '.'; }
    }
    if (!after && !over) line += ' Menghitung…';

    seen = id + ':try'; // teks pelatih yang masih dimuat jangan menimpa
    if (lastTry !== k1) { // langkah coba berganti: hentikan suara sebelumnya (memilih bidak tidak menghentikan)
      lastTry = k1; hush(); stopCoachGreeting();
      if (activeVo) activeVo.pause();
    }
    paintBoard(now, flip, last, ci, arr);
    var fresh = !!ci && cue === k1;
    if (fresh) {
      cue = '';
      if (j.cat === 'blunder' || j.cat === 'brilliant') playSfx(j.cat);
      mood = [j.cat, mine];
      if (face && face.mixer) face.mixer.react(mood[0], mood[1]);
    }
    var evt = cp === null ? '…' : Math.abs(cp) > 29000 ? 'Mat' : (cp > 0 ? '+' : '') + (cp / 100).toFixed(2);
    $('crSay').innerHTML = '<div class="cr-t">' + (ci ? '<span class="rv-ic" style="background:' + ci[2] + '">' + ci[3] + '</span>' : '') +
      '<span>' + esc(sans[n - 1] + (ci ? ': ' + ci[1] : '')) + '</span><em>' + evt + '</em></div>' +
      /* pelatih bersuara: kalimatnya dari coach-voices.json, notasi cobaan ditaruh di bawahnya */
      (voiced ? '<p id="crText">' + esc(clip ? clip.text : '…') + '</p><p class="cr-line">' + esc(text.trim()) + '</p>' : '<p id="crText">' + esc(line) + '</p>');
    if (cp !== null) paintEval(cp, flip);
    if (fresh && clip && !isMuted) { playVoice(clip.src); talk(clip.text); }
    $('rpSub').textContent = 'Coba langkah';
    $('rpNext').textContent = 'Ke Partai Asli';
    $('crBest').classList.toggle('on', mode === 'best');
    $('crWhy').classList.remove('on');
  }

  function push(m) {
    var g = curReviewGame, L = legalMoves(view), san = toSAN(view, m, L), white = view.turn === 'w';
    sel = -1; mode = '';
    if (!tri.length && g.moves[rpIdx] && g.moves[rpIdx].uci === uciOf(m)) rpIdx++; // sama dengan langkah asli: ikut partai
    else {
      tri.push(uciOf(m));
      cue = g.moves.slice(0, rpIdx).map(function (x) { return x.uci; }).concat(tri).join(' ');
    }
    renderRevPlay();
    playMoveSound(m, san, white);
  }
  function tryMove(from, to) {
    var ms = legalMoves(view).filter(function (m) { return m.from === from && m.to === to; });
    if (!ms.length) return false;
    if (ms.length === 1) { push(ms[0]); return true; }
    var white = view.turn === 'w', at = view;
    sel = -1; repaint();
    openSheet('<h3>Pilih promosi</h3><div class="promo">' + ['q', 'r', 'b', 'n'].map(function (p) {
      return '<button data-p="' + p + '" aria-label="' + PID[p] + '">' + pcSvg(white ? p.toUpperCase() : p) + '</button>';
    }).join('') + '</div>', {
      bind: function (root) {
        root.querySelectorAll('[data-p]').forEach(function (b) {
          b.onclick = function () {
            closeSheet();
            if (!$('s-revplay').hidden && view.board.join() === at.board.join()) push(ms.filter(function (m) { return m.promo === b.dataset.p; })[0]);
          };
        });
      }
    });
    return true;
  }
  function movable(s) { return legalMoves(view).some(function (m) { return m.from === s; }); }
  board.addEventListener('pointerdown', function (e) {
    var el = e.button > 0 ? null : e.target.closest('.sq'); // klik kanan dipakai untuk panah (arrows.js)
    if (!el || !view) return;
    var s = +el.dataset.s;
    aim = -1;
    /* ketuk kotak tujuan: dijalankan saat 'click', supaya di HP ketukan yang sama tidak menutup pilihan promosi */
    if (sel >= 0 && legalMoves(view).some(function (m) { return m.from === sel && m.to === s; })) { aim = s; return; }
    if (!movable(s)) { if (sel >= 0) { sel = -1; repaint(); } return; }
    grab = { id: e.pointerId, from: s, x: e.clientX, y: e.clientY, size: el.getBoundingClientRect().width, moved: false, was: sel === s };
    sel = s; silence(); repaint();
    try { board.setPointerCapture(e.pointerId); } catch (er) {}
  });
  board.addEventListener('click', function () {
    var to = aim; aim = -1;
    if (to >= 0 && sel >= 0) tryMove(sel, to);
  });
  board.addEventListener('pointermove', function (e) {
    if (!grab || e.pointerId !== grab.id) return;
    var gh = $('ghost');
    if (!grab.moved) {
      if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) <= 6) return;
      grab.moved = true;
      gh.innerHTML = pcSvg(view.board[grab.from]); gh.className = 'pcs-' + S.pcs;
      gh.style.width = gh.style.height = grab.size + 'px'; gh.hidden = false;
      var src = board.querySelector('[data-s="' + grab.from + '"]');
      if (src) src.classList.add('lift');
    }
    gh.style.left = (e.clientX - grab.size / 2) + 'px'; gh.style.top = (e.clientY - grab.size / 2) + 'px';
  });
  function drop(e) {
    if (!grab || e.pointerId !== grab.id) return;
    var d = grab; grab = null; $('ghost').hidden = true;
    if (d.moved) {
      var el = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY);
      el = el && el.closest('#rpBoard .sq');
      var to = el ? +el.dataset.s : -1;
      if (to >= 0 && to !== d.from) { if (tryMove(d.from, to)) return; playSfx('illegal'); sel = -1; }
    } else if (d.was) sel = -1; // ketuk bidak yang sama: batal pilih
    else return;
    repaint();
  }
  board.addEventListener('pointerup', drop);
  board.addEventListener('pointercancel', drop);
  function leaveTry() { tri = []; sel = -1; mode = ''; renderRevPlay(); }

  function go(i) { tri = []; sel = -1; rpIdx = i; renderRevPlay(); }
  function step() { go(rpIdx + 1); playSfx('move_self'); }
  function toggle(v) {
    if (tri.length) { mode = mode === v ? '' : v; renderRevPlay(); return; }
    if (!rpIdx) return;
    mode = mode === v ? '' : v;
    seen = curReviewGame.id + ':' + rpIdx + ':';
    renderRevPlay();
  }
  $('rpPrev').onclick = function () { if (tri.length) { tri.pop(); sel = -1; renderRevPlay(); } else go(rpIdx - 1); };
  $('crFwd').onclick = function () { if (tri.length) leaveTry(); else step(); };
  $('rpNext').onclick = function () { if (tri.length) leaveTry(); else if (rpIdx >= curReviewGame.moves.length) show('review'); else step(); };
  $('crWhy').onclick = function () { toggle('why'); };
  $('crBest').onclick = function () { toggle('best'); };
  $('rpMoves').onclick = function (e) {
    var b = e.target.closest('[data-i]');
    if (b) go(+b.dataset.i);
  };
})();
