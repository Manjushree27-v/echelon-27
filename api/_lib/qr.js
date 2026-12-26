// QR helpers (qrcode package). Returns PNG data URLs.
const QRCode = require('qrcode');

async function qrDataUrl(text, dark) {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 560,
    color: { dark: dark || '#050608', light: '#f7f4ea' },
  });
}

function dataUrlToBase64(dataUrl) {
  const i = dataUrl.indexOf(',');
  return i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
}

module.exports = { qrDataUrl, dataUrlToBase64 };
