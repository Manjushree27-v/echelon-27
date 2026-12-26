// POST /api/admin/verify  (admin only)
// Body: { id }
// Marks the team fee as paid, creates a unique check-in pass and emails it.
const crypto = require('crypto');
const { getSessionEmail } = require('../_lib/auth');
const { getSql, ensureTable } = require('../_lib/db');
const { qrDataUrl, dataUrlToBase64 } = require('../_lib/qr');
const { sendMail } = require('../_lib/email');
const cfg = require('../_lib/config');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function makeCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { ok: false, error: 'Method not allowed' });
  }
  const admin = getSessionEmail(req);
  if (!admin) return json(res, 401, { ok: false, error: 'Not signed in' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};
  const id = Number(body.id);
  if (!Number.isFinite(id) || id <= 0) return json(res, 400, { ok: false, error: 'Bad team id' });

  try {
    await ensureTable();
    const sql = getSql();
    const rows = await sql`
      SELECT id, team_name, leader_name, leader_email, members, status, payment_status, checkin_code
      FROM teams WHERE id = ${id} LIMIT 1
    `;
    if (!rows.length) return json(res, 404, { ok: false, error: 'Team not found' });
    const t = rows[0];
    if (t.status !== 'shortlisted') {
      return json(res, 400, { ok: false, error: 'Only shortlisted teams can be verified' });
    }

    const code = t.checkin_code || makeCode();
    const amount = cfg.fee();
    const site = cfg.siteUrl();
    const payload = `ECHELON36-CHECKIN|TEAM:${t.id}|CODE:${code}` + (site ? `|URL:${site}/organizer.html` : '');
    const qr = await qrDataUrl(payload);

    // Save first so the pass exists even if email is slow.
    await sql`
      UPDATE teams
      SET payment_status = 'verified',
          paid_at = COALESCE(paid_at, now()),
          checkin_code = ${code},
          fee_amount = ${amount}
      WHERE id = ${id}
    `;

    const subject = `ECHELON'36 Phase II — Payment confirmed & check-in pass (Team #${t.id})`;
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;background:#050608;color:#d9dde3;padding:28px;border-radius:8px;">
        <h2 style="color:#00c8ff;margin:0 0 8px;">ECHELON'36</h2>
        <p style="margin:0 0 18px;color:#c9a24a;letter-spacing:1px;">PHASE II CONFIRMATION</p>
        <p>Hi ${escapeHtml(t.leader_name)},</p>
        <p>We have verified the Phase II fee of <b>Rs. ${amount}</b> for team
           <b>${escapeHtml(t.team_name)}</b> (Team ID ${t.id}). Your seat is confirmed.</p>
        <div style="background:#0a1a2f;border:1px solid #0f4c75;border-radius:8px;padding:18px;text-align:center;margin:20px 0;">
          <p style="margin:0 0 10px;color:#4dd8ff;font-weight:bold;">Phase II Offline Check-in Pass</p>
          <img src="cid:checkin-qr" alt="Check-in QR" width="240" height="240" style="display:block;margin:0 auto;background:#f7f4ea;border-radius:6px;" />
          <p style="margin:12px 0 0;font-family:monospace;font-size:16px;color:#ffffff;">PASS CODE: ${code}</p>
          <p style="margin:4px 0 0;font-size:12px;color:#9aa4b2;">Team ID ${t.id} &middot; Show this QR at the offline check-in desk.</p>
        </div>
        <p>Venue: Dr. Ambedkar Institute of Technology, Bengaluru<br/>Dates: 15&ndash;17 March 2027</p>
        <p>Please carry a valid college ID for every team member.</p>
        <p style="margin-top:22px;color:#9aa4b2;font-size:12px;">This pass is unique to your team. Do not share it.</p>
      </div>`;

    let mailed = false;
    let mailError = '';
    try {
      await sendMail({
        to: t.leader_email,
        subject,
        html,
        attachments: [{
          filename: `echelon36-checkin-team-${t.id}.png`,
          content: dataUrlToBase64(qr),
          content_type: 'image/png',
        }],
      });
      mailed = true;
      await sql`UPDATE teams SET checkin_sent_at = now() WHERE id = ${id}`;
    } catch (err) {
      mailError = err.message || 'Email failed';
      console.error('verify mail error', err);
    }

    return json(res, 200, {
      ok: true,
      code,
      mailed,
      mailError,
      qr,
      message: mailed
        ? `Verified. Check-in pass emailed to ${t.leader_email}.`
        : `Verified. Pass code ${code}. Email failed: ${mailError}`,
    });
  } catch (err) {
    console.error('admin/verify error', err);
    return json(res, 500, { ok: false, error: 'Could not verify the payment' });
  }
};
