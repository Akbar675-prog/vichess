// POST /api/coach/tts  { coach, text }  ->  { url }
// Suara Fish Audio, disimpan di Supabase Storage (bucket coach-tts) supaya dibuat sekali saja.
const crypto = require('crypto');
const VOICES = { magnus: 'FISH_VOICE_MAGNUS', hikaru: 'FISH_VOICE_HIKARU', mittens: 'FISH_VOICE_MITTENS', levy: 'FISH_VOICE_LEVY' };

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const env = process.env, base = env.SUPABASE_URL;
  const { coach, text } = req.body || {};
  const voice = Object.prototype.hasOwnProperty.call(VOICES, coach) && env[VOICES[coach]];
  if (!base || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY || !env.FISH_API_KEY || !voice)
    return res.status(500).json({ error: 'env belum lengkap' });
  // hanya kalimat review, dan pendek
  if (typeof text !== 'string' || text.length > 300 || !/^(You|Your opponent|The best choice) /.test(text))
    return res.status(400).json({ error: 'teks tidak valid' });
  try {
    // hanya pengguna yang sudah masuk, supaya kredit Fish tidak dipakai orang luar
    const user = await fetch(base + '/auth/v1/user', { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: req.headers.authorization || '' } });
    if (!user.ok) return res.status(401).json({ error: 'masuk dulu' });

    const model = env.FISH_MODEL || 's2.1-pro';
    const file = crypto.createHash('sha256').update([model, voice, text].join('|')).digest('hex') + '.mp3';
    const url = base + '/storage/v1/object/public/coach-tts/' + file;
    if ((await fetch(url, { method: 'HEAD' })).ok) return res.json({ url });

    const tts = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.FISH_API_KEY, 'Content-Type': 'application/json', model },
      body: JSON.stringify({ text, reference_id: voice, format: 'mp3' })
    });
    if (!tts.ok) throw new Error('Fish ' + tts.status);
    const up = await fetch(base + '/storage/v1/object/coach-tts/' + file, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'audio/mpeg', 'x-upsert': 'true'
      },
      body: Buffer.from(await tts.arrayBuffer())
    });
    if (!up.ok) throw new Error('Storage ' + up.status);
    res.json({ url });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'gagal membuat suara' });
  }
};
