const PIECE = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'menteri', k: 'raja' };
const CAT = { brilliant: 'Brilian', great: 'Luar Biasa', best: 'Terbaik', excellent: 'Bagus Sekali', good: 'Bagus',
  book: 'Teori', inaccuracy: 'Kurang Tepat', mistake: 'Kesalahan', miss: 'Terlewat', blunder: 'Blunder' };
const SAN = /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/;
const SQ = /^[a-h][1-8]$/;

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

const MODEL = 'liquid/lfm-3-1.7b:free';

const prompt = (coach, english) =>
  `You are ${coach}, a friendly chess coach talking directly to your student. ` +
  (english
    ? 'Reply in casual English only, even though the facts are in Indonesian. Say moves in words, such as "knight takes f3", not notation. '
    : 'Balas dalam bahasa Indonesia santai. ') +
  'At most 2 sentences, no markdown. Use only the given facts; do not invent positions or threats.';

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

  if (b.line) {
    const text = LINES[b.line];
    if (!text || !voice) return res.status(400).json({ error: 'bad_line' });
    return res.status(200).json({ text, audio: await speak(text, voice) });
  }

  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return res.status(500).json({ error: 'missing_api_key' });
  const facts = buildFacts(b.facts);
  if (!facts) return res.status(400).json({ error: 'bad_facts' });

  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || MODEL,
        max_tokens: 600,
        messages: [{ role: 'system', content: prompt(coach, !!voice) }, { role: 'user', content: facts }]
      })
    });
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: 'ai_error' });
    const d = await r.json();
    const text = String(d.choices?.[0]?.message?.content || '').trim().slice(0, 400);
    if (!text) return res.status(502).json({ error: 'empty' });
    return res.status(200).json({ text, audio: await speak(text, voice) });
  } catch (e) {
    console.error(e);
    return res.status(504).json({ error: 'timeout' });
  }
};
