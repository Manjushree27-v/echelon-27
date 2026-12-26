
// Admin session helpers
// Supports multiple admin emails with a shared password.

const crypto = require('crypto');

const COOKIE = 'ec_admin';
const MAX_AGE = 60 * 60 * 8; // 8 hours

function getAdminEmails() {
  return (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(Boolean);
}

function secret() {
  return process.env.ADMIN_SESSION_SECRET || '';
}

function safeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }

  const first = Buffer.from(a);
  const second = Buffer.from(b);

  return first.length === second.length &&
    crypto.timingSafeEqual(first, second);
}

function sign(value) {
  const key = secret();

  if (!key) {
    throw new Error('ADMIN_SESSION_SECRET is not configured');
  }

  return crypto
    .createHmac('sha256', key)
    .update(value)
    .digest('hex');
}

function makeToken(email) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;

  const payload = Buffer.from(
    JSON.stringify({ email, exp })
  ).toString('base64url');

  return payload + '.' + sign(payload);
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  let expectedSignature;

  try {
    expectedSignature = sign(parts[0]);
  } catch (err) {
    return null;
  }

  if (!safeCompare(expectedSignature, parts[1])) return null;

  let data;

  try {
    data = JSON.parse(
      Buffer.from(parts[0], 'base64url').toString()
    );
  } catch (err) {
    return null;
  }

  if (
    !data.email ||
    typeof data.exp !== 'number' ||
    data.exp <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  const email = String(data.email).toLowerCase();

  if (!getAdminEmails().includes(email)) return null;

  return email;
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';

  const match = raw
    .split(';')
    .map(s => s.trim())
    .find(s => s.startsWith(name + '='));

  if (!match) return null;

  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch (err) {
    return null;
  }
}

function getSessionEmail(req) {
  return verifyToken(readCookie(req, COOKIE));
}

function setSessionCookie(res, email) {
  const token = makeToken(email);
  const secure =
    process.env.VERCEL || process.env.NODE_ENV === 'production'
      ? '; Secure'
      : '';

  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure =
    process.env.VERCEL || process.env.NODE_ENV === 'production'
      ? '; Secure'
      : '';

  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
  );
}

function checkAdminCreds(email, password) {
  const emails = getAdminEmails();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!emails.length || !adminPassword) return false;

  const normalizedEmail =
    typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!emails.includes(normalizedEmail)) return false;

  return safeCompare(password, adminPassword);
}

module.exports = {
  getSessionEmail,
  setSessionCookie,
  clearSessionCookie,
  checkAdminCreds,
  COOKIE
};
