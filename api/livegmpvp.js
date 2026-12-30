// GET /api/livegmpvp (daftar acara) | ?id=UUID (satu acara + langkah yang sudah tampil)
module.exports = async function handler(req, res) {
  const id = req.query.id;
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'id salah' });
  try {
    const r = await fetch(process.env.SUPABASE_URL + '/rest/v1/rpc/gm_live', {
      method: 'POST', headers: { apikey: process.env.SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { p_id: id } : {})
    });
    if (!r.ok) throw new Error(await r.text());
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=2');
    res.status(200).json(await r.json());
  } catch (e) { console.error(e); res.status(502).json({ error: 'gagal memuat acara' }); }
};
