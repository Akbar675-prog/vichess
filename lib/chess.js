/* ===== ViChess engine: aturan catur, notasi aljabar, bot sederhana ===== */
var FILES = 'abcdefgh';
var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
function sqn(s) { return FILES[s & 7] + (8 - (s >> 3)); }
function isW(p) { return p === p.toUpperCase(); }
var KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
var KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
var BDIR = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
var RDIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function fromFEN(fen) {
  var parts = fen.split(' ');
  var board = new Array(64).fill('');
  var i = 0, k, ch;
  for (k = 0; k < parts[0].length; k++) {
    ch = parts[0][k];
    if (ch === '/') continue;
    if (/\d/.test(ch)) i += +ch; else board[i++] = ch;
  }
  var ca = parts[2] || '-';
  var ep = parts[3] || '-';
  return {
    board: board,
    turn: parts[1] || 'w',
    castle: { K: ca.indexOf('K') >= 0, Q: ca.indexOf('Q') >= 0, k: ca.indexOf('k') >= 0, q: ca.indexOf('q') >= 0 },
    ep: ep === '-' ? -1 : (ep.charCodeAt(0) - 97) + (8 - +ep[1]) * 8,
    half: +parts[4] || 0,
    full: +parts[5] || 1
  };
}

function isAtt(b, sq, by) {
  var x = sq & 7, y = sq >> 3, w = by === 'w', i, nx, ny, p;
  var py = w ? y + 1 : y - 1, pp = w ? 'P' : 'p';
  if (py >= 0 && py < 8) {
    if (x > 0 && b[py * 8 + x - 1] === pp) return true;
    if (x < 7 && b[py * 8 + x + 1] === pp) return true;
  }
  var n = w ? 'N' : 'n';
  for (i = 0; i < 8; i++) {
    nx = x + KN[i][0]; ny = y + KN[i][1];
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && b[ny * 8 + nx] === n) return true;
  }
  var kk = w ? 'K' : 'k';
  for (i = 0; i < 8; i++) {
    nx = x + KG[i][0]; ny = y + KG[i][1];
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && b[ny * 8 + nx] === kk) return true;
  }
  var bi = w ? 'B' : 'b', ro = w ? 'R' : 'r', qu = w ? 'Q' : 'q';
  for (i = 0; i < 4; i++) {
    nx = x + BDIR[i][0]; ny = y + BDIR[i][1];
    while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      p = b[ny * 8 + nx];
      if (p) { if (p === bi || p === qu) return true; break; }
      nx += BDIR[i][0]; ny += BDIR[i][1];
    }
  }
  for (i = 0; i < 4; i++) {
    nx = x + RDIR[i][0]; ny = y + RDIR[i][1];
    while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      p = b[ny * 8 + nx];
      if (p) { if (p === ro || p === qu) return true; break; }
      nx += RDIR[i][0]; ny += RDIR[i][1];
    }
  }
  return false;
}

function genPseudo(pos) {
  var b = pos.board, castle = pos.castle, ep = pos.ep, white = pos.turn === 'w';
  var out = [];
  var s, p, t, x, y, i, nx, ny, d, c, to;
  function addPawn(from, to, piece, cap, promo) {
    if (promo) {
      var ps = ['q', 'r', 'b', 'n'];
      for (var j = 0; j < 4; j++) out.push({ from: from, to: to, piece: piece, cap: cap, promo: ps[j] });
    } else out.push({ from: from, to: to, piece: piece, cap: cap });
  }
  for (s = 0; s < 64; s++) {
    p = b[s];
    if (!p || isW(p) !== white) continue;
    x = s & 7; y = s >> 3; t = p.toLowerCase();
    if (t === 'p') {
      var dir = white ? -1 : 1, startY = white ? 6 : 1, promoY = white ? 0 : 7;
      ny = y + dir;
      if (ny >= 0 && ny < 8) {
        var f = ny * 8 + x;
        if (!b[f]) {
          addPawn(s, f, p, '', ny === promoY);
          if (y === startY && !b[(y + 2 * dir) * 8 + x]) out.push({ from: s, to: (y + 2 * dir) * 8 + x, piece: p, cap: '', flag: 'dbl' });
        }
        for (d = -1; d <= 1; d += 2) {
          nx = x + d;
          if (nx < 0 || nx > 7) continue;
          to = ny * 8 + nx; c = b[to];
          if (c && isW(c) !== white) addPawn(s, to, p, c, ny === promoY);
          else if (!c && to === ep) out.push({ from: s, to: to, piece: p, cap: white ? 'p' : 'P', flag: 'ep' });
        }
      }
    } else if (t === 'n' || t === 'k') {
      var tab = t === 'n' ? KN : KG;
      for (i = 0; i < 8; i++) {
        nx = x + tab[i][0]; ny = y + tab[i][1];
        if (nx < 0 || nx > 7 || ny < 0 || ny > 7) continue;
        to = ny * 8 + nx; c = b[to];
        if (!c || isW(c) !== white) out.push({ from: s, to: to, piece: p, cap: c });
      }
      if (t === 'k') {
        if (white && s === 60) {
          if (castle.K && !b[61] && !b[62] && b[63] === 'R' && !isAtt(b, 60, 'b') && !isAtt(b, 61, 'b') && !isAtt(b, 62, 'b'))
            out.push({ from: 60, to: 62, piece: p, cap: '', flag: 'K' });
          if (castle.Q && !b[59] && !b[58] && !b[57] && b[56] === 'R' && !isAtt(b, 60, 'b') && !isAtt(b, 59, 'b') && !isAtt(b, 58, 'b'))
            out.push({ from: 60, to: 58, piece: p, cap: '', flag: 'Q' });
        } else if (!white && s === 4) {
          if (castle.k && !b[5] && !b[6] && b[7] === 'r' && !isAtt(b, 4, 'w') && !isAtt(b, 5, 'w') && !isAtt(b, 6, 'w'))
            out.push({ from: 4, to: 6, piece: p, cap: '', flag: 'K' });
          if (castle.q && !b[3] && !b[2] && !b[1] && b[0] === 'r' && !isAtt(b, 4, 'w') && !isAtt(b, 3, 'w') && !isAtt(b, 2, 'w'))
            out.push({ from: 4, to: 2, piece: p, cap: '', flag: 'Q' });
        }
      }
    } else {
      var dirs = t === 'b' ? BDIR : t === 'r' ? RDIR : BDIR.concat(RDIR);
      for (i = 0; i < dirs.length; i++) {
        nx = x + dirs[i][0]; ny = y + dirs[i][1];
        while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
          to = ny * 8 + nx; c = b[to];
          if (!c) out.push({ from: s, to: to, piece: p, cap: '' });
          else { if (isW(c) !== white) out.push({ from: s, to: to, piece: p, cap: c }); break; }
          nx += dirs[i][0]; ny += dirs[i][1];
        }
      }
    }
  }
  return out;
}

function makeMove(pos, m) {
  var b = pos.board.slice(), white = pos.turn === 'w';
  var piece = b[m.from];
  b[m.from] = '';
  if (m.flag === 'ep') b[m.to + (white ? 8 : -8)] = '';
  if (m.promo) piece = white ? m.promo.toUpperCase() : m.promo;
  b[m.to] = piece;
  if (m.flag === 'K') { b[m.to + 1] = ''; b[m.to - 1] = white ? 'R' : 'r'; }
  if (m.flag === 'Q') { b[m.to - 2] = ''; b[m.to + 1] = white ? 'R' : 'r'; }
  var c = { K: pos.castle.K, Q: pos.castle.Q, k: pos.castle.k, q: pos.castle.q };
  if (m.piece === 'K') { c.K = false; c.Q = false; }
  if (m.piece === 'k') { c.k = false; c.q = false; }
  if (m.from === 63 || m.to === 63) c.K = false;
  if (m.from === 56 || m.to === 56) c.Q = false;
  if (m.from === 7 || m.to === 7) c.k = false;
  if (m.from === 0 || m.to === 0) c.q = false;
  return {
    board: b,
    turn: white ? 'b' : 'w',
    castle: c,
    ep: m.flag === 'dbl' ? (m.from + m.to) / 2 : -1,
    half: (m.piece.toLowerCase() === 'p' || m.cap) ? 0 : pos.half + 1,
    full: pos.full + (white ? 0 : 1)
  };
}

function findKing(b, white) { return b.indexOf(white ? 'K' : 'k'); }

function legalMoves(pos) {
  var white = pos.turn === 'w', res = [], ps = genPseudo(pos), i, np, ks;
  for (i = 0; i < ps.length; i++) {
    np = makeMove(pos, ps[i]);
    ks = findKing(np.board, white);
    if (ks >= 0 && !isAtt(np.board, ks, white ? 'b' : 'w')) res.push(ps[i]);
  }
  return res;
}

function inCheck(pos) {
  var white = pos.turn === 'w', ks = findKing(pos.board, white);
  return ks >= 0 && isAtt(pos.board, ks, white ? 'b' : 'w');
}

function toSAN(pos, m, legal) {
  var s;
  if (m.flag === 'K') s = 'O-O';
  else if (m.flag === 'Q') s = 'O-O-O';
  else {
    var t = m.piece.toUpperCase(), cap = !!m.cap;
    if (t === 'P') {
      s = (cap ? FILES[m.from & 7] + 'x' : '') + sqn(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
    } else {
      var d = '';
      var others = legal.filter(function (o) { return o.from !== m.from && o.piece === m.piece && o.to === m.to; });
      if (others.length) {
        var sameFile = others.some(function (o) { return (o.from & 7) === (m.from & 7); });
        var sameRank = others.some(function (o) { return (o.from >> 3) === (m.from >> 3); });
        if (!sameFile) d = FILES[m.from & 7];
        else if (!sameRank) d = String(8 - (m.from >> 3));
        else d = sqn(m.from);
      }
      s = t + d + (cap ? 'x' : '') + sqn(m.to);
    }
  }
  var np = makeMove(pos, m);
  if (inCheck(np)) s += legalMoves(np).length ? '+' : '#';
  return s;
}

function posKey(pos) {
  var s = '', i;
  for (i = 0; i < 64; i++) s += pos.board[i] || '.';
  return s + pos.turn + (pos.castle.K ? 'K' : '') + (pos.castle.Q ? 'Q' : '') + (pos.castle.k ? 'k' : '') + (pos.castle.q ? 'q' : '') + pos.ep;
}

function insufficient(b) {
  var minors = [], i, p, t;
  for (i = 0; i < 64; i++) {
    p = b[i];
    if (!p) continue;
    t = p.toLowerCase();
    if (t === 'k') continue;
    if (t === 'p' || t === 'r' || t === 'q') return false;
    minors.push({ t: t, c: ((i & 7) + (i >> 3)) & 1 });
  }
  if (minors.length <= 1) return true;
  return minors.every(function (m) { return m.t === 'b' && m.c === minors[0].c; });
}

function gameStatus(pos, keys) {
  var moves = legalMoves(pos);
  if (!moves.length) {
    if (inCheck(pos)) return { over: true, result: pos.turn === 'w' ? 'b' : 'w', reason: 'mat' };
    return { over: true, result: 'd', reason: 'pat' };
  }
  if (insufficient(pos.board)) return { over: true, result: 'd', reason: 'material' };
  if (pos.half >= 100) return { over: true, result: 'd', reason: '50' };
  var cur = keys[keys.length - 1], c = 0, i;
  for (i = 0; i < keys.length; i++) if (keys[i] === cur) c++;
  if (c >= 3) return { over: true, result: 'd', reason: 'ulang' };
  return { over: false, moves: moves };
}

/* ----- bot ----- */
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
  for (i = 0; i < moves.length; i++) {
    np = makeMove(pos, moves[i]);
    if (!legalMoves(np).length) sc = inCheck(np) ? 30000 : 0;
    else sc = -search(np, lv.depth - 1, -Infinity, Infinity, 1, lv.q || 0);
    sc += (Math.random() * 2 - 1) * lv.noise;
    if (sc > best) { best = sc; pick = moves[i]; }
  }
  return pick;
}
