const crypto = require('crypto');

const PIECE = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'menteri', k: 'raja' };
const CAT = { brilliant: 'Brilian', great: 'Luar Biasa', best: 'Terbaik', excellent: 'Bagus Sekali', good: 'Bagus',
  book: 'Teori', inaccuracy: 'Kurang Tepat', mistake: 'Kesalahan', miss: 'Terlewat', blunder: 'Blunder' };
const SAN = /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/;
const SQ = /^[a-h][1-8]$/;

const MODEL = 'liquid/lfm-3-1.7b:free';
const AI_TIMEOUT = 9000;

const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = 'coach-audio';
const CACHE_V = 'v2';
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
  if (bestLine) out.push(bestLine);
  if (f.mode === 'why' && SAN.test(f.reply)) {
    out.push(english ? `The strongest reply is ${sanWords(f.reply, lang)}.` : `Balasan terkuatnya ${sanWords(f.reply, lang)}.`);
  }
  return out.filter(Boolean).join(' ').slice(0, 400);
}

const prompt = (coach, english) =>
  `You are ${coach}, a friendly chess coach talking directly to your student. ` +
  (english
    ? 'Reply in casual English only, even though the facts are in Indonesian. Say moves in words, such as "knight takes f3", not notation. '
    : 'Balas dalam bahasa Indonesia santai. ') +
  'At most 2 short sentences, no markdown. Use only the given facts; do not invent positions or threats.';

function buildFacts(f) {
  if (!f || !CAT[f.cat] || !PIECE[f.piece] || !SAN.test(f.san) || !SQ.test(f.to)) return '';
  const out = [`${f.player === 'me' ? 'Murid' : 'Lawan murid'} memainkan ${f.san} (${PIECE[f.piece]} ke ${f.to}).`,
    `Penilaian: ${CAT[f.cat]}.`];
  if (PIECE[f.cap]) out.push(`Memakan ${PIECE[f.cap]}.`);
  if (f.threat && PIECE[f.threat.piece] && SQ.test(f.threat.square))
    out.push(`Mengancam ${PIECE[f.threat.piece]} di ${f.threat.square}.`);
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

async function askAI(coach, english, facts) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) { console.error('ai: missing OPENROUTER_API_KEY'); return ''; }

  async function call(withReasoning) {
    const body = {
      model: process.env.OPENROUTER_MODEL || MODEL,
      max_tokens: 600,
      temperature: 0.7,
      messages: [{ role: 'system', content: prompt(coach, english) }, { role: 'user', content: facts }]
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

  /* 3. teks review */
  const facts = buildFacts(b.facts);
  if (!facts) return res.status(400).json({ error: 'bad_facts' });

  const f = b.facts;
  const key = hashKey([CACHE_V, 'review', kcoach, english, process.env.OPENROUTER_MODEL || MODEL,
    f.player === 'me' ? 'me' : 'op', f.mode === 'best' || f.mode === 'why' ? f.mode : '',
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

  let text = await askAI(coach, english, facts);
  let fallback = false;
  if (!text) { text = fallbackText(f, english); fallback = true; }

  const saved = await cachePut({ key, coach: kcoach, kind: 'review', text, fallback });
  if (!saved) {
    /* cache mati atau gagal: kirim teks + audio langsung seperti sebelum ada cache */
    return res.status(200).json({ text, fallback, ...(await audioDirect(text, voice)) });
  }
  return res.status(200).json({ text, key, fallback });
};
