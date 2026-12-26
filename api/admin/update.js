const { getSessionEmail } = require('../_lib/auth');
const { getSql, ensureTable } = require('../_lib/db');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

const ALLOWED = new Set(['pending', 'shortlisted', 'rejected']);

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { ok: false, error: 'Method not allowed' });
  }
  const email = getSessionEmail(req);
  if (!email) return json(res, 401, { ok: false, error: 'Not signed in' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};
  const id = Number(body.id);
  const status = String(body.status || '').trim();
  if (!Number.isFinite(id) || id <= 0) return json(res, 400, { ok: false, error: 'Bad id' });
  if (!ALLOWED.has(status)) return json(res, 400, { ok: false, error: 'Bad status' });

  try {
    await ensureTable();
    const sql = getSql();
    await sql`UPDATE teams SET status = ${status} WHERE id = ${id}`;
    return json(res, 200, { ok: true });
  } catch (err) {
    console.error('update error', err);
    return json(res, 500, { ok: false, error: 'Could not update' });
  }
};