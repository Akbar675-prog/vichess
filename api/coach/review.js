const PIECE = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'menteri', k: 'raja' };
const CAT = { brilliant: 'Brilian', great: 'Luar Biasa', best: 'Terbaik', excellent: 'Bagus Sekali', good: 'Bagus',
  book: 'Teori', inaccuracy: 'Kurang Tepat', mistake: 'Kesalahan', miss: 'Terlewat', blunder: 'Blunder' };
const SAN = /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/;
const SQ = /^[a-h][1-8]$/;

const MODEL = 'liquid/lfm-3-1.7b:free';
const AI_TIMEOUT = 6000;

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

async function speak(text, voice) {
  const key = process.env.FISH_API_KEY;
  if (!key || !voice) return '';
  try {
    const r = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key,
        model: process.env.FISH_MODEL || 's2.1-pro-free' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ text, reference_id: voice, format: 'mp3', mp3_bitrate: 64 })
    });
    if (!r.ok) { console.error('fish', r.status, await r.text()); return ''; }
    return Buffer.from(await r.arrayBuffer()).toString('base64');
  } catch (e) {
    console.error('fish', e);
    return '';
  }
}

async function askAI(coach, english, facts) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) { console.error('ai: missing OPENROUTER_API_KEY'); return ''; }
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(AI_TIMEOUT),
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || MODEL,
        max_tokens: 90,
        temperature: 0.7,
        messages: [{ role: 'system', content: prompt(coach, english) }, { role: 'user', content: facts }]
      })
    });
    if (!r.ok) { console.error('ai', r.status); return ''; }
    const d = await r.json();
    return String(d.choices?.[0]?.message?.content || '').trim().slice(0, 300);
  } catch (e) {
    console.error('ai', e);
    return '';
  }
}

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

  /* 1. kalimat tetap (sapaan, menang, kalah, remis) */
  if (b.line) {
    const text = LINES[b.line];
    if (!text || !voice) return res.status(400).json({ error: 'bad_line' });
    return res.status(200).json({ text, audio: await speak(text, voice) });
  }

  /* 2. audio saja, untuk teks yang sudah ditampilkan */
  if (typeof b.say === 'string') {
    const text = b.say.trim().slice(0, 300);
    if (!text || !voice) return res.status(400).json({ error: 'bad_say' });
    return res.status(200).json({ audio: await speak(text, voice) });
  }

  /* 3. teks review (cepat), audio opsional */
  const facts = buildFacts(b.facts);
  if (!facts) return res.status(400).json({ error: 'bad_facts' });

  const english = !!voice;
  let text = await askAI(coach, english, facts);
  let fallback = false;
  if (!text) { text = fallbackText(b.facts, english); fallback = true; }

  if (b.noAudio) return res.status(200).json({ text, fallback });
  return res.status(200).json({ text, fallback, audio: await speak(text, voice) });
};
