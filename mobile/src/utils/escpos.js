// Standard ESC/POS command builder for 58mm thermal receipt printers (32 chars/line)

const LINE_WIDTH = 32;

const ESC = '\x1B';
const GS = '\x1D';

const CMD = {
  INIT: `${ESC}@`,
  ALIGN_LEFT: `${ESC}a\x00`,
  ALIGN_CENTER: `${ESC}a\x01`,
  BOLD_ON: `${ESC}E\x01`,
  BOLD_OFF: `${ESC}E\x00`,
  DOUBLE_SIZE: `${GS}!\x11`,
  DOUBLE_HEIGHT: `${GS}!\x01`,
  NORMAL_SIZE: `${GS}!\x00`,
  FEED_AND_CUT: `\n\n\n${GS}V\x42\x00`,
};

const PAYMENT_LABELS = {
  cash: 'Cash',
  card: 'Card',
  transfer: 'Bank / QR',
  credit: 'Credit',
};

// Keep strictly printable ASCII so 58mm thermal printers don't print garbled bytes
const toAscii = (value = '') =>
  String(value)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const formatMoney = (amount) => Number(amount || 0).toFixed(2);

const padRightLeft = (left, right, width = LINE_WIDTH) => {
  const cleanLeft = toAscii(left);
  const cleanRight = toAscii(right);
  const maxLeft = Math.max(1, width - cleanRight.length - 1);
  const trimmedLeft =
    cleanLeft.length > maxLeft ? cleanLeft.slice(0, maxLeft) : cleanLeft;
  const spaces = Math.max(1, width - trimmedLeft.length - cleanRight.length);
  return `${trimmedLeft}${' '.repeat(spaces)}${cleanRight}`;
};

const wrapLines = (text, width = LINE_WIDTH) => {
  const clean = toAscii(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word.slice(0, width);
    } else if (current.length + 1 + word.length <= width) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word.slice(0, width);
    }
  }
  if (current) lines.push(current);
  return lines;
};

const formatDateShort = (dateInput) => {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
};

const DIVIDER = '-'.repeat(LINE_WIDTH);
const DOUBLE_DIVIDER = '='.repeat(LINE_WIDTH);

export const buildEscPosReceipt58mm = (bill, shop = {}) => {
  const shopName = toAscii(shop?.shopName || shop?.name || 'Kade Potha');
  const shopAddress = toAscii(shop?.shopAddress || '');
  const shopPhone = toAscii(shop?.phone || '');
  const billNumber = toAscii(bill?.billNumber || '');
  const dateStr = formatDateShort(bill?.createdAt);
  const payLabel =
    PAYMENT_LABELS[String(bill?.paymentMethod || 'cash').toLowerCase()] || 'Cash';
  const customer = toAscii(bill?.customerName || 'Walk-in');

  const lines = [];
  lines.push(CMD.INIT);

  // Header
  lines.push(CMD.ALIGN_CENTER);
  lines.push(CMD.BOLD_ON);
  lines.push(CMD.DOUBLE_HEIGHT);
  for (const line of wrapLines(shopName, LINE_WIDTH)) {
    lines.push(`${line}\n`);
  }
  lines.push(CMD.NORMAL_SIZE);
  lines.push(CMD.BOLD_OFF);

  if (shopAddress) {
    for (const line of wrapLines(shopAddress, LINE_WIDTH)) {
      lines.push(`${line}\n`);
    }
  }
  if (shopPhone) {
    lines.push(`Tel: ${shopPhone}\n`);
  }

  // Meta
  lines.push(CMD.ALIGN_LEFT);
  lines.push(`${DIVIDER}\n`);
  if (billNumber) lines.push(`Bill: ${billNumber}\n`);
  if (dateStr) lines.push(`Date: ${dateStr}\n`);
  lines.push(`${padRightLeft(`Pay: ${payLabel}`, customer)}\n`);
  lines.push(`${DIVIDER}\n`);

  // Columns Header
  lines.push(CMD.BOLD_ON);
  lines.push(`${padRightLeft('Item', 'Amount(Rs)')}\n`);
  lines.push(CMD.BOLD_OFF);
  lines.push(`${DIVIDER}\n`);

  // Items
  const items = Array.isArray(bill?.items) ? bill.items : [];
  for (const item of items) {
    const itemName = toAscii(item.name || 'Item');
    const qty = Number(item.qty) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    const lineTotal =
      item.lineTotal !== undefined ? Number(item.lineTotal) : qty * unitPrice;

    for (const nameLine of wrapLines(itemName, LINE_WIDTH)) {
      lines.push(`${nameLine}\n`);
    }
    const qtyDetail = `  ${qty} x ${formatMoney(unitPrice)}`;
    lines.push(`${padRightLeft(qtyDetail, formatMoney(lineTotal))}\n`);
  }

  // Totals
  lines.push(`${DIVIDER}\n`);
  const subtotal =
    bill?.subtotal !== undefined
      ? Number(bill.subtotal)
      : items.reduce(
          (sum, i) =>
            sum +
            (i.lineTotal !== undefined
              ? Number(i.lineTotal)
              : (Number(i.qty) || 0) * (Number(i.unitPrice) || 0)),
          0
        );
  const discount = Number(bill?.discount) || 0;
  const total =
    bill?.total !== undefined ? Number(bill.total) : Math.max(0, subtotal - discount);
  const cashReceived = Number(bill?.cashReceived) || total;
  const change =
    bill?.changeAmount !== undefined
      ? Number(bill.changeAmount)
      : bill?.change !== undefined
      ? Number(bill.change)
      : Math.max(0, cashReceived - total);

  lines.push(`${padRightLeft('Subtotal', formatMoney(subtotal))}\n`);
  if (discount > 0) {
    lines.push(`${padRightLeft('Discount', `-${formatMoney(discount)}`)}\n`);
  }

  lines.push(`${DOUBLE_DIVIDER}\n`);
  lines.push(CMD.BOLD_ON);
  lines.push(CMD.DOUBLE_HEIGHT);
  lines.push(`${padRightLeft('TOTAL', `Rs.${formatMoney(total)}`)}\n`);
  lines.push(CMD.NORMAL_SIZE);
  lines.push(CMD.BOLD_OFF);
  lines.push(`${DOUBLE_DIVIDER}\n`);

  if (String(bill?.paymentMethod || 'cash').toLowerCase() === 'cash') {
    lines.push(`${padRightLeft('Cash Received', formatMoney(cashReceived))}\n`);
    lines.push(`${padRightLeft('Balance/Change', formatMoney(change))}\n`);
  }

  // Footer
  lines.push(`${DIVIDER}\n`);
  lines.push(CMD.ALIGN_CENTER);
  lines.push('Thank you! Come again!\n');
  lines.push('Powered by Kade Potha\n');
  lines.push(CMD.ALIGN_LEFT);
  lines.push(CMD.FEED_AND_CUT);

  return lines.join('');
};

export const buildEscPosTestPage58mm = (shop = {}) => {
  const shopName = toAscii(shop?.shopName || shop?.name || 'Kade Potha');
  return [
    CMD.INIT,
    CMD.ALIGN_CENTER,
    CMD.BOLD_ON,
    CMD.DOUBLE_HEIGHT,
    `${shopName}\n`,
    CMD.NORMAL_SIZE,
    CMD.BOLD_OFF,
    `${DIVIDER}\n`,
    '58mm Bluetooth Printer Ready\n',
    `Date: ${formatDateShort(new Date())}\n`,
    `${DIVIDER}\n`,
    'Kade Potha POS Test OK!\n',
    CMD.ALIGN_LEFT,
    CMD.FEED_AND_CUT,
  ].join('');
};

export const asciiToBase64 = (binaryStr) => {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  let i = 0;
  while (i < binaryStr.length) {
    const c1 = binaryStr.charCodeAt(i++) & 0xff;
    const c2 = i < binaryStr.length ? binaryStr.charCodeAt(i++) & 0xff : NaN;
    const c3 = i < binaryStr.length ? binaryStr.charCodeAt(i++) & 0xff : NaN;

    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (Number.isNaN(c2) ? 0 : c2 >> 4);
    const e3 = Number.isNaN(c2)
      ? 64
      : ((c2 & 15) << 2) | (Number.isNaN(c3) ? 0 : c3 >> 6);
    const e4 = Number.isNaN(c3) ? 64 : c3 & 63;

    output +=
      chars.charAt(e1) +
      chars.charAt(e2) +
      (e3 === 64 ? '=' : chars.charAt(e3)) +
      (e4 === 64 ? '=' : chars.charAt(e4));
  }
  return output;
};
