// POST /api/admin/updates  (admin only)
// Body: { title, body }
const { getSessionEmail } = require('../_lib/auth');
const { getSql, ensureTable } = require('../_lib/db');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  const admin = getSessionEmail(req);
  if (!admin) return json(res, 401, { ok: false, error: 'Not signed in' });

  if (req.method === 'GET') {
    try {
      await ensureTable();
      const sql = getSql();
      const rows = await sql`SELECT id, title, body, created_at FROM updates ORDER BY id DESC LIMIT 50`;
      return json(res, 200, { ok: true, updates: rows });
    } catch (err) {
      console.error('admin updates get error', err);
      return json(res, 500, { ok: false, error: 'Could not load updates' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { ok: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};
  const title = String(body.title || '').trim();
  const text = String(body.body || '').trim();
  if (!title || title.length > 140) return json(res, 400, { ok: false, error: 'Update title is required (max 140)' });

  try {
    await ensureTable();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO updates (title, body) VALUES (${title}, ${text || null}) RETURNING id
    `;
    return json(res, 201, { ok: true, id: rows[0].id });
  } catch (err) {
    console.error('admin updates post error', err);
    return json(res, 500, { ok: false, error: 'Could not add the update' });
  }
};
