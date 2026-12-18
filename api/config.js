// Vercel Serverless Function: GET /api/config
// Membaca env var Vercel dan mengirimkannya ke browser.
// Isi env var dengan ANON / PUBLISHABLE key, bukan service_role.
module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_KEY
  });
};
