const PIECE = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'menteri', k: 'raja' };
const CAT = { brilliant: 'Brilian', great: 'Luar Biasa', best: 'Terbaik', excellent: 'Bagus Sekali', good: 'Bagus',
  book: 'Teori', inaccuracy: 'Kurang Tepat', mistake: 'Kesalahan', miss: 'Terlewat', blunder: 'Blunder' };
const SAN = /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/;
const SQ = /^[a-h][1-8]$/;

const prompt = (coach) =>
  `Kamu ${coach}, pelatih catur yang ramah. Bicara langsung ke murid dalam bahasa Indonesia santai, ` +
  'maksimal 2 kalimat, tanpa markdown. Pakai hanya fakta yang diberikan, jangan mengarang posisi atau ancaman.';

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

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return res.status(500).json({ error: 'missing_api_key' });

  let coach, facts;
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    coach = String(b.coach || 'Pelatih').replace(/[^a-zA-Z ]/g, '').slice(0, 30);
    facts = buildFacts(b.facts);
  } catch (e) {
    return res.status(400).json({ error: 'bad_json' });
  }
  if (!facts) return res.status(400).json({ error: 'bad_facts' });

  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || 'openrouter/free',
        max_tokens: 600,
        messages: [{ role: 'system', content: prompt(coach) }, { role: 'user', content: facts }]
      })
    });
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: 'ai_error' });
    const d = await r.json();
    const text = String(d.choices?.[0]?.message?.content || '').trim().slice(0, 400);
    if (!text) return res.status(502).json({ error: 'empty' });
    return res.status(200).json({ text });
  } catch (e) {
    console.error(e);
    return res.status(504).json({ error: 'timeout' });
  }
};
