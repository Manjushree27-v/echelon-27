const { getSql, ensureTable } = require('./_lib/db');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function validEmail(v) {
  return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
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

  const teamName = String(body.teamName || '').trim();
  const leaderName = String(body.leaderName || '').trim();
  const leaderEmail = String(body.leaderEmail || '').trim();
  const college = String(body.college || '').trim();
  const phone = String(body.phone || '').trim();
  const domain = String(body.domain || '').trim();
  const members = Array.isArray(body.members) ? body.members : [];

  if (!teamName || teamName.length > 80) return json(res, 400, { ok: false, error: 'Team name is required' });
  if (!leaderName) return json(res, 400, { ok: false, error: 'Leader name is required' });
  if (!validEmail(leaderEmail)) return json(res, 400, { ok: false, error: 'Leader email is invalid' });
  if (!college) return json(res, 400, { ok: false, error: 'College is required' });
  if (!phone) return json(res, 400, { ok: false, error: 'Phone is required' });
  if (!domain) return json(res, 400, { ok: false, error: 'Domain is required' });
  if (members.length < 1 || members.length > 3) return json(res, 400, { ok: false, error: 'Team must have 2 to 4 members total' });

  const cleanMembers = [];
  for (const m of members) {
    const name = String((m && m.name) || '').trim();
    const email = String((m && m.email) || '').trim();
    if (!name) return json(res, 400, { ok: false, error: 'Every member needs a name' });
    if (!validEmail(email)) return json(res, 400, { ok: false, error: 'Every member needs a valid email' });
    cleanMembers.push({ name, email });
  }

  try {
    await ensureTable();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO teams (team_name, leader_name, leader_email, college, phone, domain, members)
      VALUES (${teamName}, ${leaderName}, ${leaderEmail}, ${college}, ${phone}, ${domain}, ${JSON.stringify(cleanMembers)}::jsonb)
      RETURNING id
    `;
    return json(res, 201, { ok: true, id: rows[0].id });
  } catch (err) {
    console.error('register error', err);
    return json(res, 500, { ok: false, error: 'Could not save the registration. Try again.' });
  }
};