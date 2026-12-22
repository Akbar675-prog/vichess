'use strict';
function openReview(g) {
  curReviewGame = g;
  function maybePlayBrilliant(game) {
    if (!game || !game.review || brilliantPlayedIds[game.id]) return;
    var myKey = game.you === 'w' ? 'w' : 'b';
    if (game.review.counts[myKey] && game.review.counts[myKey].brilliant > 0) {
      brilliantPlayedIds[game.id] = true;
      playSfx('brilliant');
    }
  }
  function open(game) {
    withVoices(game, function () { renderReview(game); show('review'); maybePlayBrilliant(game); });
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
$('rvBack').onclick = function () { show('home'); };
$('rvNew').onclick = function () { show('new'); };
$('rvShare').onclick = function () {
  if (!curReviewGame) return;
  var s = curReviewGame.moves.map(function (m, i) { return (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m.san; }).join(' ');
  toast('Notasi disalin!');
  try { navigator.clipboard.writeText(s); } catch (e) {}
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
var renderRevPlay, withVoices;
(function () {
  var NAMA = PID, mode = '', seen = '';

  var IC = {
    best: 'M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.1 5.5 22l1.7-7.4-5.7-5 7.5-.7z',
    excellent: 'M2 10h4v11H2zM8 21V10l5-8c1.5 0 2.5 1.2 2.2 2.7L14.5 9H20a2 2 0 0 1 2 2.3l-1.5 8a2 2 0 0 1-2 1.7z',
    good: 'M9.5 17.5L4 12l2.2-2.2 3.3 3.3 8.3-8.3L20 7z',
    book: 'M3 5c3-1.5 6-1 8 .5V20c-2-1.5-5-2-8-.5zM21 5c-3-1.5-6-1-8 .5V20c2-1.5 5-2 8-.5z'
  };
  CAT_INFO.forEach(function (c) {
    if (IC[c[0]]) c[3] = '<svg class="ci-ic" viewBox="0 0 24 24"><path d="' + IC[c[0]] + '"/></svg>';
  });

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
  function coachText(f) {
    if (f.mode === 'best') return 'The best choice here was ' + f.best + ', shown by the green arrow.';
    var bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].indexOf(f.cat) >= 0;
    var t = (f.player === 'me' ? 'You' : 'Your opponent') + ' played ' + f.san + '. ';
    if (f.mate) return t + 'Checkmate!';
    t += EN_CAT[f.cat] || '';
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
  /* suara Fish dari server (tersimpan di Supabase Storage). URL dicatat di g.review.voices,
     file MP3 diunduh ke memori supaya pemutaran langsung jalan */
  var voiceSrcs = {}, jobs = {};
  function timedFetch(url, opt) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 30000);
    opt = opt || {};
    opt.signal = c.signal;
    return fetch(url, opt).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.blob();
    }).then(function (b) { clearTimeout(t); return b; }, function (e) { clearTimeout(t); throw e; });
  }
  function requestUrl(coach, say) {
    return VC.token().then(function (tk) {
      if (!tk) throw new Error('belum masuk');
      return timedFetch('/api/coach/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk },
        body: JSON.stringify({ coach: coach.id, text: say })
      });
    }).then(function (b) { return b.text(); }).then(function (t) { return JSON.parse(t).url; });
  }
  /* -> Promise src yang siap diputar */
  function voiceSrc(g, coach, text) {
    var say = spoken(text), k = coach.id + '|' + say;
    if (!voiceSrcs[k]) {
      var all = g.review.voices || (g.review.voices = {});
      var saved = all[coach.id] || (all[coach.id] = {});
      var load = function (url) {
        saved[say] = url;
        return timedFetch(url).then(function (b) { return URL.createObjectURL(b); });
      };
      var fresh = function () {
        return requestUrl(coach, say).then(function (url) {
          /* kalau unduhan gagal, tetap putar langsung dari URL */
          return load(url).catch(function () { return url; });
        });
      };
      voiceSrcs[k] = saved[say] ? load(saved[say]).catch(function () { delete saved[say]; return fresh(); }) : fresh();
      voiceSrcs[k].catch(function () { delete voiceSrcs[k]; });
    }
    return voiceSrcs[k];
  }
  function savedCount(g, coach) {
    return Object.keys((g.review.voices && g.review.voices[coach.id]) || {}).length;
  }
  /* siapkan narasi semua langkah, dua sekaligus; berhenti setelah 3 gagal beruntun */
  function prepare(g, coach) {
    var id = g.id + '|' + coach.id;
    if (jobs[id]) return jobs[id];
    var ps = revPositions(g), texts = [], n, before = savedCount(g, coach);
    for (n = 1; n < ps.length; n++) texts.push(coachText(factsFor(g, ps, n, '')));
    var job = jobs[id] = { done: 0, total: texts.length, failed: 0, onStep: null };
    var i = 0, streak = 0;
    function next() {
      if (i >= texts.length || streak >= 3) return Promise.resolve();
      return voiceSrc(g, coach, texts[i++]).then(function () { streak = 0; }, function (e) {
        streak++; job.failed++; console.warn('tts', e);
      }).then(function () {
        job.done++;
        if (job.onStep) job.onStep();
        return next();
      });
    }
    job.promise = Promise.all([next(), next()]).then(function () {
      delete jobs[id];
      job.failed += job.total - job.done;
      if (savedCount(g, coach) !== before) saveHistoryAll(g);
    });
    return job;
  }
  /* tahan halaman review sampai suara siap; bisa dilewati */
  withVoices = function (g, done) {
    var coach = coachById(coachSelId);
    if (isMuted || VOICED.indexOf(coach.id) < 0 || !g.moves.length) { done(); return; }
    var job = prepare(g, coach), opened = false;
    openSheet('<div class="scan-box"><h3>Menyiapkan Suara…</h3><p id="voTxt"></p><div class="scan-bar"><i id="voBar"></i></div>' +
      '<div class="btns"><button class="btn ghost" id="voSkip">Lewati</button></div></div>', { lock: true });
    function paint() {
      if (opened || !$('voTxt')) return;
      $('voTxt').textContent = job.done + ' / ' + job.total + ' langkah';
      $('voBar').style.width = Math.round(job.done / job.total * 100) + '%';
    }
    function finish() {
      if (opened) return;
      opened = true; job.onStep = null;
      closeSheet(); done();
    }
    job.onStep = paint;
    $('voSkip').onclick = finish;
    paint();
    job.promise.then(function () {
      if (!opened && job.failed) toast('Sebagian suara belum siap.');
      finish();
    }, function (e) { console.error('tts', e); finish(); });
  };
  var warned = false, oldLines = {};
  function speak(g, coach, text, key, facts) {
    if (isMuted) return;
    function live() { return seen === key && !$('s-revplay').hidden; }
    function play(src, said) {
      if (!src || !live()) return;
      playVoice(src);
      talk(said);
    }
    voiceSrc(g, coach, text).then(function (src) { play(src, text); }).catch(function (e) {
      console.warn('tts', e);
      if (!warned) { warned = true; toast('Suara baru belum aktif (' + e.message + '), memakai suara server lama.'); }
      if (live()) oldVoice(coach, facts, key, live, play).catch(function (er) { console.error('tts lama', er); });
    });
  }
  /* jalur lama (teks dan suara dari AI), dipakai kalau /api/coach/tts gagal */
  function oldVoice(coach, facts, key, live, play) {
    var k = key + coach.id;
    function src(d) { return d.audioUrl || (d.audio ? 'data:audio/mpeg;base64,' + d.audio : ''); }
    oldLines[k] = oldLines[k] || apiCoach({ coach: coach.name, facts: facts }).then(function (d) {
      if (src(d) || !d.key) return { text: d.text, src: src(d) };
      return apiCoach({ coach: coach.name, say: true, key: d.key }).then(function (a) { return { text: d.text, src: src(a) }; });
    });
    oldLines[k].catch(function () { delete oldLines[k]; });
    return oldLines[k].then(function (d) {
      if (!live()) return;
      if (d.text && $('crText')) $('crText').textContent = d.text;
      play(d.src, d.text || '');
    });
  }

  /* karakter di review: diam, hanya mulut yang bergerak (tanpa animasi sapaan) */
  var face = null, faceId = '';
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
    lipReuse = (inst.animationNames || []).filter(function (n) { return /mouth|talk|speak|lip|mimic|speech/i.test(n) && !/^visemes_/.test(n); });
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
    var img = $('crAv'), ok = coach.rive && CONFIG.rive.supported.indexOf(coach.id) >= 0 && window.rive && window.rive.Rive;
    if (faceId === (ok ? coach.id : '')) return;
    if (face) { try { face.cleanup(); } catch (e) {} face = null; }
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
    var inst = new window.rive.Rive({
      src: coachRivUrl(coach), canvas: cv, autoplay: false,
      onLoad: function () {
        if (faceId !== coach.id || !box.parentNode) return;
        img.hidden = true; box.hidden = false;
        inst.resizeDrawingSurfaceToCanvas();
        face = inst;
        showViseme(face, 'X');
        if (activeVo && !activeVo.ended) talk($('crText').textContent);
      },
      onLoadError: function (e) { console.warn('[Lip] review', e); }
    });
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
    if (seen.indexOf(id + ':') !== 0) mode = '';
    var key = seen = id + ':' + mode;

    var flip = g.you === 'b', st = rpIdx ? g.review.steps[rpIdx - 1] : null, next = g.review.steps[rpIdx];
    var view = ps[rpIdx], shown = null, ci = null, arr = '', title = 'Siap diulas?', text = 'Tekan Selanjutnya, kita bahas langkah demi langkah.', facts = '';

    if (st) {
      var prev = ps[rpIdx - 1], u = g.moves[rpIdx - 1].uci;
      var m = legalMoves(prev).filter(function (x) { return uciOf(x) === u; })[0];
      var reply = next ? find(view, next.bestSan) : null;
      var who = st.side === g.you ? 'Kamu' : 'Lawan', bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].indexOf(st.cat) >= 0;
      var mate = st.san.indexOf('#') >= 0, th = mate ? [] : threats(view, m.to, st.side);
      ci = CAT_INFO.filter(function (c) { return c[0] === st.cat; })[0];
      shown = m;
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

    var h = '', row, col, x, y, s, cls, badge;
    for (row = 0; row < 8; row++) for (col = 0; col < 8; col++) {
      x = flip ? 7 - col : col; y = flip ? 7 - row : row; s = y * 8 + x;
      cls = 'sq ' + (((x + y) & 1) ? 'd' : 'l'); badge = '';
      if (shown && (s === shown.from || s === shown.to)) cls += ' lm';
      if (shown && s === shown.to) {
        cls += ' hasb';
        badge = '<span class="bdg' + (col === 7 ? ' lf' : '') + (row === 0 ? ' tp' : '') + '" style="background:' + ci[2] + '">' + ci[3] + '</span>';
      }
      h += '<div class="' + cls + '">' +
        (col === 0 ? '<span class="co r">' + (8 - y) + '</span>' : '') +
        (row === 7 ? '<span class="co f">' + FILES[x] + '</span>' : '') +
        (view.board[s] ? pcSvg(view.board[s]) : '') + badge + '</div>';
    }
    $('rpBoard').innerHTML = h + '<svg class="cr-arr" viewBox="0 0 8 8">' + arr + '</svg>';
    applyLook();
    applyBoardImg($('rpBoard'), pick(BOARDS, S.board), flip);

    var ev = g.review.evals[rpIdx] || 0, coach = coachById(coachSelId);
    var evt = Math.abs(ev) > 29000 ? 'Mat' : (ev > 0 ? '+' : '') + (ev / 100).toFixed(2);
    $('crAv').src = coachImgUrl(coach);
    reviewFace(coach);
    if (VOICED.indexOf(coach.id) >= 0) text = facts ? coachText(facts) : "Ready? Tap Selanjutnya and we'll go through it move by move.";
    $('crSay').innerHTML = '<div class="cr-t">' + (ci ? '<span class="rv-ic" style="background:' + ci[2] + '">' + ci[3] + '</span>' : '') +
      '<span>' + esc(title) + '</span><em>' + evt + '</em></div><p id="crText">' + esc(text) + '</p>';
    var bar = $('crEval').style;
    bar.height = Math.max(2, Math.min(98, winProb(ev))) + '%';
    bar.top = flip ? '0' : 'auto'; bar.bottom = flip ? 'auto' : '0';
    $('rpSub').textContent = rpIdx + ' / ' + max;
    $('rpNext').textContent = rpIdx === max ? 'Selesai' : 'Selanjutnya';
    $('crWhy').classList.toggle('on', mode === 'why');
    $('crBest').classList.toggle('on', mode === 'best');

    var list = $('rpMoves');
    list.innerHTML = g.moves.map(function (mv, i) {
      return (i % 2 ? '' : '<span class="mn">' + (i / 2 + 1) + '.</span>') +
        '<button class="mv' + (i === rpIdx - 1 ? ' cur' : '') + '" data-i="' + (i + 1) + '">' + esc(mv.san) + '</button>';
    }).join('');
    var cur = list.querySelector('.cur');
    if (cur) list.scrollLeft += cur.getBoundingClientRect().left - list.getBoundingClientRect().left - list.clientWidth / 2;
    hush();
    stopCoachGreeting();
    if (facts && VOICED.indexOf(coach.id) >= 0) speak(g, coach, text, key, facts);
  };

  function go(i) { rpIdx = i; renderRevPlay(); }
  function step() { go(rpIdx + 1); playSfx('move_self'); }
  function toggle(v) {
    if (!rpIdx) return;
    mode = mode === v ? '' : v;
    seen = curReviewGame.id + ':' + rpIdx + ':';
    renderRevPlay();
  }
  $('rpPrev').onclick = function () { go(rpIdx - 1); };
  $('crFwd').onclick = step;
  $('rpNext').onclick = function () { if (rpIdx >= curReviewGame.moves.length) show('review'); else step(); };
  $('crWhy').onclick = function () { toggle('why'); };
  $('crBest').onclick = function () { toggle('best'); };
  $('rpMoves').onclick = function (e) {
    var b = e.target.closest('[data-i]');
    if (b) go(+b.dataset.i);
  };
})();

