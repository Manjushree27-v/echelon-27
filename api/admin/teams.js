const { getSessionEmail } = require('../_lib/auth');
const { getSql, ensureTable } = require('../_lib/db');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(res, 405, { ok: false, error: 'Method not allowed' });
  }
  const email = getSessionEmail(req);
  if (!email) return json(res, 401, { ok: false, error: 'Not signed in' });

  try {
    await ensureTable();
    const sql = getSql();
    const rows = await sql`
      SELECT id, team_name, leader_name, leader_email, college, phone, domain, members, status,
             payment_status, txn_ref, paid_at, checkin_code, checkin_sent_at, fee_amount, created_at
      FROM teams
      ORDER BY created_at DESC
    `;
    return json(res, 200, { ok: true, teams: rows });
  } catch (err) {
    console.error('teams error', err);
    return json(res, 500, { ok: false, error: 'Could not load teams' });
  }
};
