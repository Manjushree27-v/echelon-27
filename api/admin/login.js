const { checkAdminCreds, setSessionCookie, clearSessionCookie } = require('../_lib/auth');

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }
    body = body || {};
    const email = String(body.email || '').trim();
    const password = String(body.password || '');
    if (!checkAdminCreds(email, password)) {
      return json(res, 401, { ok: false, error: 'Wrong email or password' });
    }
    setSessionCookie(res, email);
    return json(res, 200, { ok: true });
  }
  if (req.method === 'DELETE') {
    clearSessionCookie(res);
    return json(res, 200, { ok: true });
  }
  res.setHeader('Allow', 'POST, DELETE');
  return json(res, 405, { ok: false, error: 'Method not allowed' });
};