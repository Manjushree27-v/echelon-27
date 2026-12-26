// POST /api/pay/start
// Body: { teamId } or { email }
// Returns payment details for a shortlisted team: UPI QR, amount, bank details.
const { getSql, ensureTable } = require('../_lib/db');
const { qrDataUrl } = require('../_lib/qr');
const cfg = require('../_lib/config');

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
  const email = String(body.email || '').trim().toLowerCase();

  if (!Number.isFinite(teamId) && !email) {
    return json(res, 400, { ok: false, error: 'Enter your team id or leader email' });
  }

  try {
    await ensureTable();
    const sql = getSql();
    const rows = teamId && Number.isFinite(teamId)
      ? await sql`SELECT id, team_name, leader_email, status, payment_status, txn_ref, fee_amount FROM teams WHERE id = ${teamId} LIMIT 1`
      : await sql`SELECT id, team_name, leader_email, status, payment_status, txn_ref, fee_amount FROM teams WHERE lower(leader_email) = ${email} ORDER BY id DESC LIMIT 1`;

    if (!rows.length) return json(res, 404, { ok: false, error: 'Team not found' });
    const t = rows[0];

    if (t.status !== 'shortlisted' && t.payment_status !== 'verified') {
      return json(res, 403, { ok: false, error: 'This team is not shortlisted for Phase II yet' });
    }

    const amount = cfg.fee();
    const note = `ECHELON36 P2 T${t.id}`;
    const upi = cfg.upiUri(amount, note);
    const qr = upi ? await qrDataUrl(upi) : '';

    return json(res, 200, {
      ok: true,
      team: {
        id: t.id,
        name: t.team_name,
        status: t.status,
        paymentStatus: t.payment_status,
        txnRef: t.txn_ref || '',
        feeAmount: t.fee_amount || amount,
      },
      amount,
      upiId: cfg.upiId(),
      payeeName: cfg.payeeName(),
      upiUri: upi,
      qr,
      bank: cfg.bank(),
      note,
    });
  } catch (err) {
    console.error('pay/start error', err);
    return json(res, 500, { ok: false, error: 'Could not load payment details' });
  }
};
