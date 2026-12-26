// Payment details. Set these in Vercel environment variables.
// Nothing here is secret except the email / admin keys in other files.
function fee() {
  const n = Number(process.env.PHASE2_FEE || 1000);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 1000;
}

function upiId() {
  return process.env.UPI_ID || '';
}

function payeeName() {
  return process.env.UPI_PAYEE_NAME || "ECHELON'36";
}

function bank() {
  return {
    accountName: process.env.BANK_ACCOUNT_NAME || '',
    accountNumber: process.env.BANK_ACCOUNT_NUMBER || '',
    ifsc: process.env.BANK_IFSC || '',
    bankName: process.env.BANK_NAME || '',
  };
}

// UPI payment link (works with every UPI app).
function upiUri(amount, note) {
  const pa = upiId();
  if (!pa) return '';
  const params = new URLSearchParams({
    pa,
    pn: payeeName(),
    am: String(amount),
    cu: 'INR',
    tn: note || "ECHELON'36 Phase II fee",
  });
  return 'upi://pay?' + params.toString();
}

function siteUrl() {
  return (process.env.SITE_URL || '').replace(/\/+$/, '');
}

module.exports = { fee, upiId, payeeName, bank, upiUri, siteUrl };
