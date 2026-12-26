// POST /api/pay/submit
// Body: { teamId, txnRef }
// Saves the UPI / bank transaction reference. Admin verifies it later.
const { getSql, ensureTable } = require('../_lib/db');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { ok: false, error: 'Method not allowed' });
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};
  const teamId = Number(body.teamId);
  const txnRef = String(body.txnRef || '').trim();
  if (!Number.isFinite(teamId) || teamId <= 0) return json(res, 400, { ok: false, error: 'Bad team id' });
  if (txnRef.length < 4 || txnRef.length > 80) return json(res, 400, { ok: false, error: 'Enter a valid transaction / UTR number' });

  try {
    await ensureTable();
    const sql = getSql();
    const rows = await sql`SELECT id, status, payment_status FROM teams WHERE id = ${teamId} LIMIT 1`;
    if (!rows.length) return json(res, 404, { ok: false, error: 'Team not found' });
    if (rows[0].status !== 'shortlisted' && rows[0].payment_status !== 'verified') {
      return json(res, 403, { ok: false, error: 'This team is not shortlisted for Phase II yet' });
    }
    await sql`
      UPDATE teams
      SET txn_ref = ${txnRef},
          payment_status = CASE WHEN payment_status = 'verified' THEN 'verified' ELSE 'submitted' END
      WHERE id = ${teamId}
    `;
    return json(res, 200, { ok: true, message: 'Payment details received. We will verify and email your pass.' });
  } catch (err) {
    console.error('pay/submit error', err);
    return json(res, 500, { ok: false, error: 'Could not save the transaction id' });
  }
};
