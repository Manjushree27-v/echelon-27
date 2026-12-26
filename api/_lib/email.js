// Sends email through Resend (https://resend.com). Uses fetch, no extra package.
// Env: RESEND_API_KEY, MAIL_FROM (must be a verified sender), optional MAIL_REPLY_TO
async function sendMail({ to, subject, html, attachments }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY is not set');
  const from = process.env.MAIL_FROM || "ECHELON'36 <onboarding@resend.dev>";

  const payload = { from, to: Array.isArray(to) ? to : [to], subject, html };
  if (process.env.MAIL_REPLY_TO) payload.reply_to = process.env.MAIL_REPLY_TO;
  if (attachments && attachments.length) payload.attachments = attachments;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
  if (!res.ok) {
    throw new Error('Mail failed: ' + (data.message || data.error || res.status));
  }
  return data;
}

module.exports = { sendMail };
