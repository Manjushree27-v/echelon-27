// GET /api/updates — public list of updates (newest first).
const { getSql, ensureTable } = require('./_lib/db');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(res, 405, { ok: false, error: 'Method not allowed' });
  }
  try {
    await ensureTable();
    const sql = getSql();
    const rows = await sql`SELECT id, title, body, created_at FROM updates ORDER BY id DESC LIMIT 50`;
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
    return json(res, 200, { ok: true, updates: rows });
  } catch (err) {
    console.error('updates error', err);
    return json(res, 500, { ok: false, error: 'Could not load updates' });
  }
};
