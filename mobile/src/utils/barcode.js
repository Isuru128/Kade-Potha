// Strictly 1D retail/product barcodes only (excludes QR, Aztec, DataMatrix, PDF417)
export const BARCODE_TYPES = [
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code128',
  'code39',
  'code93',
  'itf14',
  'codabar',
];

const ALLOWED_BARCODE_TYPES = new Set([
  ...BARCODE_TYPES,
  // Android ML Kit numeric 1D barcode format IDs
  '1',    // CODE_128
  '2',    // CODE_39
  '4',    // CODE_93
  '8',    // CODABAR
  '32',   // EAN_13
  '64',   // EAN_8
  '128',  // ITF
  '512',  // UPC_A
  '1024', // UPC_E
]);

const URL_OR_NON_BARCODE_PATTERN =
  /(:\/\/|www\.|mailto:|tel:|sms:|wifi:|vcard:|fb\.|facebook\.|instagram\.|youtu|wa\.me|\s)/i;
const VALID_BARCODE_VALUE_PATTERN = /^[A-Za-z0-9\-.$+/%]{4,48}$/;

export const isValidProductBarcode = (type, rawData) => {
  const normalizedType = String(type ?? '').trim().toLowerCase();
  if (normalizedType && !ALLOWED_BARCODE_TYPES.has(normalizedType)) {
    return false;
  }

  const code = String(rawData ?? '').trim();
  if (!code) return false;
  if (URL_OR_NON_BARCODE_PATTERN.test(code)) return false;
  return VALID_BARCODE_VALUE_PATTERN.test(code);
};

export const formatLKR = (amount) => {
  const num = Number(amount) || 0;
  return `Rs. ${num.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};
