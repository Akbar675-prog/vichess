const crypto = require('crypto');

const PIECE = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'menteri', k: 'raja' };
const CAT = { brilliant: 'Brilian', great: 'Luar Biasa', best: 'Terbaik', excellent: 'Bagus Sekali', good: 'Bagus',
  book: 'Teori', inaccuracy: 'Kurang Tepat', mistake: 'Kesalahan', miss: 'Terlewat', blunder: 'Blunder' };
const SAN = /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/;
const SQ = /^[a-h][1-8]$/;

const MODEL = 'z-ai/glm-5.3:free';
const AI_TIMEOUT = 25000; // model gratis ini lumayan lambat

const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = 'coach-audio';
const CACHE_V = 'v5'; // dinaikkan supaya teks lama yang salah tidak dipakai lagi
const FALLBACK_TTL = 10 * 60 * 1000;

const VOICES = {
  mittens: '4877abd965af4a9abaaaf124e3619115',
  hikaru: '9da64266c5634d958913d5220a09e6a1',
  magnus: '913b80e159c045bea5025943a44f7670',
  levy: 'db2a50e04c7842bbb211e4ef6bff2471',
  'gotham chess': 'db2a50e04c7842bbb211e4ef6bff2471'
};

const LINES = {
  greet: "Hey, it's Levy, GothamChess! Ready to play? Pick your color and let's go.",
  win: "You won! Great job. Let's review the game together.",
  lose: "No worries, this is a chance to learn. Let's review it together.",
  draw: "It's a draw! Let's see which moves could be better."
};

/* ---------- fallback tanpa AI ---------- */
const WORDS = {
  en: {
    P: { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', p: 'pawn' },
    to: 'to', takes: 'takes', promo: 'promoting to', oo: 'castles kingside', ooo: 'castles queenside',
    check: ', check', mate: ', checkmate'
  },
  id: {
    P: { K: 'raja', Q: 'menteri', R: 'benteng', B: 'gajah', N: 'kuda', p: 'pion' },
    to: 'ke', takes: 'memakan', promo: 'promosi menjadi', oo: 'rokade pendek', ooo: 'rokade panjang',
    check: ', skak', mate: ', skakmat'
  }
};

function sanWords(san, lang) {
  const W = WORDS[lang];
  const tail = san.endsWith('#') ? W.mate : san.endsWith('+') ? W.check : '';
  const core = san.replace(/[+#]$/, '');
  if (core === 'O-O-O') return W.ooo + tail;
  if (core === 'O-O') return W.oo + tail;
  const m = /^([KQRBN])?[a-h]?[1-8]?(x)?([a-h][1-8])(?:=([QRBN]))?$/.exec(core);
  if (!m) return san;
  const piece = W.P[m[1] || 'p'];
  let s = m[2] ? `${piece} ${W.takes} ${m[3]}` : `${piece} ${W.to} ${m[3]}`;
  if (m[4]) s += `, ${W.promo} ${W.P[m[4]]}`;
  return s + tail;
}

const FB_CAT = {
  en: {
    brilliant: "That's a brilliant move!", great: 'Great move!', best: "That's the best move.",
    excellent: 'Excellent move.', good: "That's a good move.", book: "That's a standard book move.",
    inaccuracy: "That's a bit inaccurate.", mistake: "That's a mistake.",
    miss: 'That missed a big chance.', blunder: "That's a blunder."
  },
  id: {
    brilliant: 'Langkah yang brilian!', great: 'Langkah luar biasa!', best: 'Itu langkah terbaik.',
    excellent: 'Langkah bagus sekali.', good: 'Langkah yang bagus.', book: 'Itu langkah teori yang umum.',
    inaccuracy: 'Langkah ini kurang tepat.', mistake: 'Langkah ini sebuah kesalahan.',
    miss: 'Langkah ini melewatkan peluang besar.', blunder: 'Itu blunder.'
  }
};

function fallbackText(f, english) {
  const lang = english ? 'en' : 'id';
  const me = f.player === 'me';
  const hasBest = SAN.test(f.best) && f.best !== f.san;
  const bestLine = hasBest
    ? (english ? `The best move was ${sanWords(f.best, lang)}.` : `Langkah terbaiknya adalah ${sanWords(f.best, lang)}.`)
    : '';
  if (f.mode === 'best' && bestLine) return bestLine;

  const who = english ? (me ? 'You' : 'Your opponent') : (me ? 'Kamu' : 'Lawanmu');
  const verb = english ? 'played' : 'memainkan';
  const out = [`${who} ${verb} ${sanWords(f.san, lang)}.`, FB_CAT[lang][f.cat]];
  const P = WORDS[lang].P;
  const name = (p) => P[p === 'p' ? 'p' : p.toUpperCase()];
  if (PIECE[f.cap]) out.push(english ? `It captures ${me ? "your opponent's" : 'your'} ${name(f.cap)}.`
    : `Memakan ${name(f.cap)} ${me ? 'lawan' : 'kamu'}.`);
  if (f.threat && PIECE[f.threat.piece] && SQ.test(f.threat.square))
    out.push(english ? `It threatens ${me ? "your opponent's" : 'your'} ${name(f.threat.piece)} on ${f.threat.square}.`
      : `Mengancam ${name(f.threat.piece)} ${me ? 'lawan' : 'kamu'} di ${f.threat.square}.`);
  if (bestLine && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(f.cat)) out.push(bestLine);
  if (f.mode === 'why' && SAN.test(f.reply)) {
    out.push(english ? `The strongest reply is ${sanWords(f.reply, lang)}.` : `Balasan terkuatnya ${sanWords(f.reply, lang)}.`);
  }
  return out.filter(Boolean).join(' ').slice(0, 400);
}

const prompt = (coach, english, me) => {
  const opening = english ? (me ? 'You' : 'Your opponent') : (me ? 'Kamu' : 'Lawanmu');
  return [
    `You are ${coach}, a warm, sharp chess coach reviewing one move with your student.`,
    english ? 'Write in casual English.' : 'Tulis dalam bahasa Indonesia santai.',
    `Your reply MUST start with "${opening}".`,
    '"You" always means the student. Never use "I" or "my": you are not playing.',
    'The facts are the only truth. You cannot see the board, so never mention a piece, square, attack, defence or plan that is not in the facts.',
    'Only the "Move made" was played. A "better move" or "strongest reply" was NOT played: say "could" or "can" for it.',
    'Say moves in words ("knight to f3"), never notation. At most 2 short sentences, under 200 characters, plain text only.',
    english ? [
      'Examples:',
      "Facts: Move made by the opponent: the opponent's pawn moved to c5 (c5). Rating: book. Strongest reply for the student (not played): knight to f3.",
      'Reply: Your opponent played pawn to c5, a well-known book move. You can answer with knight to f3.',
      "Facts: Move made by the student: the student's queen moved to h5 (Qh5). Rating: mistake. Better move for the student (not played): knight to f3.",
      "Reply: You brought the queen to h5, and that's a mistake. Knight to f3 could have been better."
    ].join('\n') : ''
  ].filter(Boolean).join('\n');
};

const EN_CAT = { brilliant: 'brilliant', great: 'great', best: 'best', excellent: 'excellent', good: 'good',
  book: 'book (opening theory)', inaccuracy: 'inaccuracy', mistake: 'mistake', miss: 'missed chance', blunder: 'blunder' };

function buildFacts(f, english) {
  if (!f || !CAT[f.cat] || !PIECE[f.piece] || !SAN.test(f.san) || !SQ.test(f.to)) return '';
  const me = f.player === 'me';
  const threat = f.threat && PIECE[f.threat.piece] && SQ.test(f.threat.square);

  if (english) {
    const P = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
    const mover = me ? "the student's" : "the opponent's";
    const other = me ? "the opponent's" : "the student's";
    const out = [`Move made by ${me ? 'the student' : 'the opponent'}: ${mover} ${P[f.piece]} moved to ${f.to} (${f.san}).`,
      `Rating: ${EN_CAT[f.cat]}.`];
    if (PIECE[f.cap]) out.push(`It captured ${other} ${P[f.cap]}.`);
    if (threat) out.push(`It now threatens ${other} ${P[f.threat.piece]} on ${f.threat.square}.`);
    if (SAN.test(f.best) && f.best !== f.san) out.push(`Better move for ${me ? 'the student' : 'the opponent'} (not played): ${sanWords(f.best, 'en')}.`);
    if (SAN.test(f.reply)) out.push(`Strongest reply for ${me ? 'the opponent' : 'the student'} (not played): ${sanWords(f.reply, 'en')}.`);
    if (f.mode === 'best') out.push('Explain why the better move is recommended.');
    if (f.mode === 'why') out.push('Explain the reason for the rating.');
    return out.join(' ');
  }

  const out = [`${me ? 'Murid' : 'Lawan murid'} memainkan ${f.san} (${PIECE[f.piece]} ke ${f.to}).`,
    `Penilaian: ${CAT[f.cat]}.`];
  if (PIECE[f.cap]) out.push(`Memakan ${PIECE[f.cap]}.`);
  if (threat) out.push(`Mengancam ${PIECE[f.threat.piece]} di ${f.threat.square}.`);
  if (SAN.test(f.best) && f.best !== f.san) out.push(`Yang terbaik: ${f.best}.`);
  if (SAN.test(f.reply)) out.push(`Balasan terkuat berikutnya: ${f.reply}.`);
  if (f.mode === 'best') out.push('Jelaskan kenapa langkah terbaik itu disarankan.');
  if (f.mode === 'why') out.push('Jelaskan alasan penilaiannya.');
  return out.join(' ');
}

/* ---------- cache Supabase: murni optimasi, kegagalan tidak boleh merusak apa pun ---------- */
const sbOn = () => !!(SB_URL && SB_KEY);
const sbHeaders = (extra) => Object.assign({ apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, extra || {});
const publicUrl = (path) => `${SB_URL}/storage/v1/object/public/${BUCKET}/${path}`;
const hashKey = (parts) => crypto.createHash('sha256').update(parts.join('|')).digest('hex');

async function cacheGet(key) {
  if (!sbOn()) return null;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/coach_cache?key=eq.${key}&select=*&limit=1`,
      { headers: sbHeaders(), signal: AbortSignal.timeout(3000) });
    if (!r.ok) { console.error('cache get', r.status); return null; }
    return (await r.json())[0] || null;
  } catch (e) { console.error('cache get', e); return null; }
}

async function cachePut(row) {
  if (!sbOn()) return false;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/coach_cache?on_conflict=key`, {
      method: 'POST',
      headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify(Object.assign({ audio_path: null, created_at: new Date().toISOString() }, row)),
      signal: AbortSignal.timeout(3000)
    });
    if (!r.ok) { console.error('cache put', r.status, await r.text()); return false; }
    return true;
  } catch (e) { console.error('cache put', e); return false; }
}

async function cacheSetAudio(key, path) {
  try {
    const r = await fetch(`${SB_URL}/rest/v1/coach_cache?key=eq.${key}`, {
      method: 'PATCH',
      headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({ audio_path: path }),
      signal: AbortSignal.timeout(3000)
    });
    return r.ok;
  } catch (e) { console.error('cache audio', e); return false; }
}

async function uploadAudio(path, buf) {
  try {
    const r = await fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${path}`, {
      method: 'POST',
      headers: sbHeaders({ 'Content-Type': 'audio/mpeg', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' }),
      body: buf,
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) console.error('upload', r.status, await r.text());
    return r.ok;
  } catch (e) { console.error('upload', e); return false; }
}

/* ---------- TTS & AI ---------- */
async function tts(text, voice) {
  const key = process.env.FISH_API_KEY;
  if (!key || !voice) return null;
  try {
    const r = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key,
        model: process.env.FISH_MODEL || 's2.1-pro-free' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ text, reference_id: voice, format: 'mp3', mp3_bitrate: 64 })
    });
    if (!r.ok) { console.error('fish', r.status, await r.text()); return null; }
    return Buffer.from(await r.arrayBuffer());
  } catch (e) {
    console.error('fish', e);
    return null;
  }
}

/* audio untuk key yang sudah tersimpan: URL kalau cache sehat, base64 kalau tidak */
async function audioFor(key, text, voice) {
  const buf = await tts(text, voice);
  if (!buf) return {};
  if (sbOn()) {
    const path = key + '.mp3';
    if (await uploadAudio(path, buf) && await cacheSetAudio(key, path)) return { audioUrl: publicUrl(path) };
  }
  return { audio: buf.toString('base64') };
}

/* audio langsung tanpa cache sama sekali */
async function audioDirect(text, voice) {
  const buf = await tts(text, voice);
  return buf ? { audio: buf.toString('base64') } : {};
}

async function askAI(coach, english, facts, me, system) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) { console.error('ai: missing OPENROUTER_API_KEY'); return ''; }

  async function call(withReasoning) {
    const body = {
      model: process.env.OPENROUTER_MODEL || MODEL,
      max_tokens: 3000, // reasoning selalu aktif dan ikut memakan token
      temperature: 0.4,
      messages: [{ role: 'system', content: system || prompt(coach, english, me) }, { role: 'user', content: facts }]
    };
    if (withReasoning) body.reasoning = { effort: 'low' };
    return fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(AI_TIMEOUT),
      body: JSON.stringify(body)
    });
  }

  try {
    let r = await call(true);
    if (r.status === 400) r = await call(false);
    if (!r.ok) { console.error('ai', r.status, (await r.text()).slice(0, 200)); return ''; }
    const d = await r.json();
    const ch = d.choices?.[0];
    const text = String(ch?.message?.content || '')
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .trim()
      .slice(0, 300);
    if (!text) console.error('ai: empty content, finish_reason =', ch?.finish_reason);
    return text;
  } catch (e) {
    console.error('ai', e);
    return '';
  }
}

/* tolak jawaban yang menyebut jenis bidak di luar fakta */
function ghost(text, facts) {
  return ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].some((p) => {
    const re = new RegExp('\\b' + p + 's?\\b', 'i');
    return re.test(text) && !re.test(facts);
  });
}

/* ---------- handler ---------- */
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  let b, coach, voice;
  try {
    b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    coach = String(b.coach || 'Pelatih').replace(/[^a-zA-Z ]/g, '').slice(0, 30);
    voice = VOICES[coach.toLowerCase()];
  } catch (e) {
    return res.status(400).json({ error: 'bad_json' });
  }
  const kcoach = coach.toLowerCase();
  const english = !!voice;

  /* 1. kalimat tetap: sapaan, menang, kalah, remis */
  if (b.line) {
    const text = LINES[b.line];
    if (!text || !voice) return res.status(400).json({ error: 'bad_line' });
    const key = hashKey([CACHE_V, 'line', kcoach, b.line]);
    const hit = await cacheGet(key);
    if (hit && hit.audio_path) return res.status(200).json({ text, audioUrl: publicUrl(hit.audio_path), cached: true });
    const saved = hit ? true : await cachePut({ key, coach: kcoach, kind: 'line', text, fallback: false });
    if (!saved) return res.status(200).json({ text, ...(await audioDirect(text, voice)) });
    return res.status(200).json({ text, ...(await audioFor(key, text, voice)) });
  }

  /* 2. audio untuk teks yang sudah tersimpan (dikunci lewat key) */
  if (b.say) {
    if (!voice || typeof b.key !== 'string' || !/^[a-f0-9]{64}$/.test(b.key)) return res.status(400).json({ error: 'bad_say' });
    const hit = await cacheGet(b.key);
    if (!hit || hit.coach !== kcoach) return res.status(404).json({ error: 'no_text' });
    if (hit.audio_path) return res.status(200).json({ audioUrl: publicUrl(hit.audio_path), cached: true });
    return res.status(200).json(await audioFor(b.key, hit.text, voice));
  }

  /* komentar akhir permainan: tidak disimpan di Supabase */
  if (b.end) {
    const e = b.end;
    if (!voice || !LINES[e.result] || !Array.isArray(e.moves)) return res.status(400).json({ error: 'bad_end' });
    const moves = e.moves.slice(0, 8).filter((m) => typeof m === 'string' && SAN.test(m));
    const white = e.color !== 'b';
    const mine = moves.filter((m, i) => (i % 2 === 0) === white);
    const theirs = moves.filter((m, i) => (i % 2 === 0) !== white);
    const say = (list) => list.map((m) => sanWords(m, 'en')).join(', ') || 'none';
    const facts = `The student played ${white ? 'White' : 'Black'} and the result for the student is: ${e.result}` +
      `${e.reason === 'menyerah' && e.result === 'lose' ? ' (the student resigned)' : ''}. ` +
      `Student's first moves: ${say(mine)}. Opponent's first moves: ${say(theirs)}.`;
    const system = `You are ${coach}, a playful chess coach. The game just ended. Tease your student in a friendly way about ` +
      'their first move or opening, then invite them to review. "You" means the student. Use only the given facts. ' +
      'Casual English, at most 2 short sentences, under 160 characters, plain text, never insulting. ' +
      'Style example: "Pawn to e4, huh? Wanna play like Bobby Fischer? Let\'s see how it went."';
    const text = (await askAI(coach, true, facts, true, system)) || LINES[e.result];
    return res.status(200).json({ text, ...(await audioDirect(text, voice)) });
  }

  /* 3. teks review */
  const facts = buildFacts(b.facts, english);
  if (!facts) return res.status(400).json({ error: 'bad_facts' });

  const f = b.facts;
  const me = f.player === 'me';
  const key = hashKey([CACHE_V, 'review', process.env.COACH_AI || '', kcoach, english, process.env.OPENROUTER_MODEL || MODEL,
    me ? 'me' : 'op', f.mode === 'best' || f.mode === 'why' ? f.mode : '',
    f.san, f.cat, SAN.test(f.best) ? f.best : '', SAN.test(f.reply) ? f.reply : '',
    f.piece, f.to, PIECE[f.cap] ? f.cap : '',
    f.threat && PIECE[f.threat.piece] && SQ.test(f.threat.square) ? f.threat.piece + f.threat.square : '']);

  const hit = await cacheGet(key);
  if (hit && (!hit.fallback || Date.now() - Date.parse(hit.created_at) < FALLBACK_TTL)) {
    return res.status(200).json({
      text: hit.text, key, fallback: hit.fallback, cached: true,
      ...(hit.audio_path ? { audioUrl: publicUrl(hit.audio_path) } : {})
    });
  }

  /* set env COACH_AI=0 untuk memakai teks bawaan tanpa AI */
  const useAI = process.env.COACH_AI !== '0';
  let text = useAI ? await askAI(coach, english, facts, me) : fallbackText(f, english);
  /* model kecil bisa salah pemilik bidak: tolak jawaban yang tidak diawali subjek yang benar */
  if (english && f.mode !== 'best' && !(me ? /^You(?!r opponent)/ : /^Your opponent/).test(text)) text = '';
  if (useAI && english && ghost(text, facts)) text = '';
  let fallback = false;
  if (!text) { text = fallbackText(f, english); fallback = true; }

  const saved = await cachePut({ key, coach: kcoach, kind: 'review', text, fallback });
  if (!saved) {
    /* cache mati atau gagal: kirim teks + audio langsung seperti sebelum ada cache */
    return res.status(200).json({ text, fallback, ...(await audioDirect(text, voice)) });
  }
  return res.status(200).json({ text, key, fallback });
};

module.exports.config = { maxDuration: 60 };
