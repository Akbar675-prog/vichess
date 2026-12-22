'use strict';
var CAT_INFO = [
  ['brilliant', 'Brilian', '#1baca6', '!!'],
  ['great', 'Luar Biasa', '#5bc0be', '!'],
  ['best', 'Terbaik', '#4e9f50', '★'],
  ['excellent', 'Bagus Sekali', '#81b64c', '✓'],
  ['good', 'Bagus', '#a0c850', '•'],
  ['book', 'Teori', '#c49b63', '📖'],
  ['inaccuracy', 'Kurang Tepat', '#f5c32c', '?!'],
  ['mistake', 'Kesalahan', '#e68a2e', '?'],
  ['miss', 'Terlewat', '#e06c53', '×'],
  ['blunder', 'Blunder', '#d1544a', '??']
];

function winProb(cp) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }

function sfEval(moves, ms) {
  function run() {
    return new Promise(function (res, rej) {
      if (!SF.w) { rej(new Error('mesin belum siap')); return; }
      var score = 0;
      var guard = setTimeout(function () {
        SF.w.postMessage('stop'); SF.w.onmessage = sfOnMsg; rej(new Error('mesin tidak menjawab'));
      }, ms + 15000);
      SF.w.onmessage = function (e) {
        var l = String(e.data), s = /score (cp|mate) (-?\d+)/.exec(l);
        if (s && !/(lowerbound|upperbound)/.test(l)) {
          var n = +s[2];
          score = s[1] === 'cp' ? n : (n > 0 ? 30000 - n : -30000 - n);
        }
        var b = /^bestmove\s+(\S+)/.exec(l);
        if (b) { clearTimeout(guard); SF.w.onmessage = sfOnMsg; res({ cp: score, best: b[1] }); }
      };
      SF.w.postMessage('setoption name UCI_LimitStrength value false');
      SF.w.postMessage('position startpos' + (moves.length ? ' moves ' + moves.join(' ') : ''));
      SF.w.postMessage('go movetime ' + ms);
    });
  }
  var p = SF.chain.then(run, run);
  SF.chain = p.then(function () {}, function () {});
  return p;
}
function localEval(pos) {
  var list = legalMoves(pos), best = list[0], top = -Infinity;
  orderMoves(list);
  list.forEach(function (m) {
    var sc = -search(makeMove(pos, m), 1, -Infinity, -top, 1, 4);
    if (sc > top) { top = sc; best = m; }
  });
  return { cp: top, best: uciOf(best) };
}

var anRunning = {};
var SCAN_HTML = '<div class="scan-box"><h3>Memindai Permainan…</h3><p id="scanTxt">Menyiapkan mesin…</p><div class="scan-bar"><i id="scanBar"></i></div></div>';
function runAnalysis(g, onDone, quiet) {
  /* partai yang sedang dianalisis tidak dipindai dua kali, cukup ikut menunggu */
  var waiting = anRunning[g.id];
  if (waiting) {
    if (!quiet) openSheet(SCAN_HTML, { lock: true });
    waiting.push({ fn: onDone, quiet: quiet, g: g });
    return;
  }
  var waiters = anRunning[g.id] = [{ fn: onDone, quiet: quiet, g: g }];
  function finish(ok) {
    delete anRunning[g.id];
    if (waiters.some(function (w) { return !w.quiet; })) { closeSheet(); if (!ok) toast('Analisis gagal.'); }
    waiters.forEach(function (w) {
      if (ok) { w.g.review = g.review; w.fn(w.g); }
      else if (w.quiet) w.fn(null);
    });
  }
  /* bisa ada dua bilah progres (dialog akhir dan lembar pindai), perbarui semuanya */
  function each(sel, f) { [].forEach.call(document.querySelectorAll(sel), f); }
  var pos = fromFEN(START_FEN), list = [pos], mvs = [], ev = [], useSf = false;
  g.moves.every(function (x) {
    var m = legalMoves(pos).filter(function (y) { return uciOf(y) === x.uci; })[0];
    if (!m) return false;
    pos = makeMove(pos, m); list.push(pos); mvs.push(m); return true;
  });
  var total = mvs.length;
  if (!quiet) openSheet(SCAN_HTML, { lock: true });

  function evalAt(i) {
    var p = list[i];
    if (!legalMoves(p).length) return Promise.resolve({ cp: inCheck(p) ? -30000 : 0, best: '' });
    function local() {
      return new Promise(function (res) { setTimeout(function () { res(localEval(p)); }, 10); });
    }
    if (!useSf) return local();
    var ucis = g.moves.slice(0, i).map(function (x) { return x.uci; });
    return sfEval(ucis, 300).catch(function () { useSf = false; return local(); });
  }
  function scan(i) {
    if (i > total) return Promise.resolve();
    return evalAt(i).then(function (r) {
      ev.push(r);
      each('#scanBar', function (el) { el.style.width = Math.round(i / (total || 1) * 100) + '%'; });
      each('#scanTxt', function (el) { el.textContent = i + ' / ' + total + ' langkah'; });
      return scan(i + 1);
    });
  }
  function mean(a) {
    if (!a.length) return 0;
    var s = 0, h = 0;
    a.forEach(function (v) { s += v; h += 1 / Math.max(v, 10); });
    return Math.round((s / a.length + a.length / h) / 2 * 10) / 10;
  }
  function build() {
    var counts = { w: {}, b: {} }, acc = { w: [], b: [] }, steps = [], prevLoss = 0;
    var ph = { w: { open: [], mid: [], end: [] }, b: { open: [], mid: [], end: [] } };
    CAT_INFO.forEach(function (c) { counts.w[c[0]] = 0; counts.b[c[0]] = 0; });
    var evals = list.map(function (p, i) { return p.turn === 'w' ? ev[i].cp : -ev[i].cp; });
    function clip(v) { return Math.max(-1500, Math.min(1500, v)); }

    mvs.forEach(function (m, i) {
      var p = list[i], side = p.turn, legal = legalMoves(p);
      var isBest = uciOf(m) === ev[i].best;
      var best = ev[i].cp, played = isBest ? best : -ev[i + 1].cp;
      var loss = Math.max(0, winProb(clip(best)) - winProb(clip(played)));
      var a = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
      var no = Math.floor(i / 2) + 1, t = m.piece.toLowerCase();
      var sac = t !== 'p' && t !== 'k' && !m.cap && isAtt(list[i + 1].board, m.to, side === 'w' ? 'b' : 'w');
      var cat;
      if (no <= 5 && loss <= 3) cat = 'book';
      else if (isBest || loss <= 0.5) cat = (sac && played >= 0 && best < 700) ? 'brilliant' : (prevLoss > 15 ? 'great' : 'best');
      else if (loss <= 2) cat = 'excellent';
      else if (loss <= 5) cat = 'good';
      else if (loss <= 10) cat = 'inaccuracy';
      else if (best >= 200 && played < 50) cat = 'miss';
      else if (loss <= 20) cat = 'mistake';
      else cat = 'blunder';
      prevLoss = loss;

      counts[side][cat]++;
      acc[side].push(a);
      ph[side][no <= 10 ? 'open' : no <= 25 ? 'mid' : 'end'].push(a);
      var bm = legal.filter(function (x) { return uciOf(x) === ev[i].best; })[0];
      steps.push({ idx: i, side: side, san: g.moves[i].san, bestSan: bm ? toSAN(p, bm, legal) : g.moves[i].san,
        cat: cat, cpLoss: Math.round(Math.max(0, clip(best) - clip(played))), evalW: evals[i + 1] });
    });

    var w = mean(acc.w), b = mean(acc.b);
    function est(x) { return Math.round(100 + 2800 * Math.pow(x / 100, 4)); }
    function phase(k) {
      return { w: ph.w[k].length ? Math.round(mean(ph.w[k])) : '-', b: ph.b[k].length ? Math.round(mean(ph.b[k])) : '-' };
    }
    g.review = { v: 2, acc: { w: w, b: b }, est: { w: est(w), b: est(b) }, counts: counts, evals: evals, steps: steps,
      phase: { open: phase('open'), mid: phase('mid'), end: phase('end') } };
    saveHistoryAll(g);
  }

  (SF.state === 'ready' && SF.w ? Promise.resolve() : sfLoad()).then(function () { useSf = true; }, function () {})
    .then(function () { return scan(0); })
    .then(function () { build(); finish(true); })
    .catch(function (e) { console.error(e); finish(false); });
}
