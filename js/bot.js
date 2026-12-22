var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

function pieceBonus(t, x, y, white, endgame) {
  var cd = (3.5 - Math.abs(x - 3.5)) + (3.5 - Math.abs(y - 3.5));
  switch (t) {
    case 'p': { var adv = white ? (6 - y) : (y - 1); return adv * 7 + ((x === 3 || x === 4) ? adv * 3 : 0); }
    case 'n': return cd * 7;
    case 'b': return cd * 4;
    case 'q': return cd * 1.5;
    case 'r': return (white ? y === 1 : y === 6) ? 20 : 0;
    case 'k': return endgame ? cd * 8 : -cd * 6 + ((white ? y === 7 : y === 0) ? 12 : 0);
  }
  return 0;
}

function evalPos(pos) {
  var b = pos.board, sc = 0, queens = 0, s, p;
  for (s = 0; s < 64; s++) if (b[s] && b[s].toLowerCase() === 'q') queens++;
  var end = queens === 0, white, t, v;
  for (s = 0; s < 64; s++) {
    p = b[s];
    if (!p) continue;
    white = isW(p); t = p.toLowerCase();
    v = VAL[t] + pieceBonus(t, s & 7, s >> 3, white, end);
    sc += white ? v : -v;
  }
  return pos.turn === 'w' ? sc : -sc;
}

function orderMoves(ms) {
  ms.forEach(function (m) {
    m._o = (m.cap ? 10 * VAL[m.cap.toLowerCase()] - VAL[m.piece.toLowerCase()] : 0) + (m.promo ? 800 : 0);
  });
  ms.sort(function (a, b) { return b._o - a._o; });
}

function qsearch(pos, alpha, beta, qd) {
  var stand = evalPos(pos);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (qd <= 0) return stand;
  var white = pos.turn === 'w';
  var caps = genPseudo(pos).filter(function (m) { return m.cap || m.promo; });
  orderMoves(caps);
  for (var i = 0; i < caps.length; i++) {
    var np = makeMove(pos, caps[i]);
    var ks = findKing(np.board, white);
    if (ks < 0 || isAtt(np.board, ks, white ? 'b' : 'w')) continue;
    var sc = -qsearch(np, -beta, -alpha, qd - 1);
    if (sc >= beta) return sc;
    if (sc > alpha) alpha = sc;
  }
  return alpha;
}

function search(pos, depth, alpha, beta, ply, qd) {
  if (depth <= 0) return qsearch(pos, alpha, beta, qd);
  var moves = legalMoves(pos);
  if (!moves.length) return inCheck(pos) ? -30000 + ply : 0;
  orderMoves(moves);
  var best = -Infinity;
  for (var i = 0; i < moves.length; i++) {
    var sc = -search(makeMove(pos, moves[i]), depth - 1, -beta, -alpha, ply + 1, qd);
    if (sc > best) best = sc;
    if (sc > alpha) alpha = sc;
    if (alpha >= beta) break;
  }
  return best;
}

function pickBotMove(pos, lv) {
  var moves = legalMoves(pos);
  if (!moves.length) return null;
  if (lv.rand && Math.random() < lv.rand) return moves[Math.floor(Math.random() * moves.length)];
  orderMoves(moves);
  var best = -Infinity, pick = moves[0], i, np, sc;
  var oppColor = pos.turn === 'w' ? 'b' : 'w';
  for (i = 0; i < moves.length; i++) {
    var m = moves[i];
    np = makeMove(pos, m);
    if (!legalMoves(np).length) sc = inCheck(np) ? 30000 : 0;
    else sc = -search(np, lv.depth - 1, -Infinity, Infinity, 1, lv.q || 0);

    if (lv.style === 'tal_sacrifice') {
      var pt = m.piece.toLowerCase();
      var isSacCandidate = (pt === 'q' || pt === 'r' || pt === 'b' || pt === 'n') && !m.cap && isAtt(np.board, m.to, oppColor);
      if (isSacCandidate) {
        sc += inCheck(np) ? 140 : 85;
      }
    }

    sc += (Math.random() * 2 - 1) * lv.noise;
    if (sc > best) { best = sc; pick = m; }
  }
  return pick;
}
