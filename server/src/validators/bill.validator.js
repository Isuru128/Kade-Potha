import ApiError from '../utils/ApiError.js';

const ALLOWED_PAYMENT_METHODS = ['cash', 'card', 'transfer', 'credit'];

const isNonNegativeNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0;
};

export const validateCreateBill = (req, _res, next) => {
  const { items, discount, paymentMethod, cashReceived } = req.body || {};
  const errors = [];

  if (!Array.isArray(items) || items.length === 0) {
    errors.push('At least one item is required to create a bill');
  } else {
    items.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Item #${index + 1} is invalid`);
        return;
      }
      if (!item.name || typeof item.name !== 'string' || !item.name.trim()) {
        errors.push(`Item #${index + 1} name is required`);
      }
      const qty = Number(item.qty);
      if (!Number.isFinite(qty) || qty <= 0) {
        errors.push(`Item #${index + 1} quantity must be greater than 0`);
      }
      if (!isNonNegativeNumber(item.unitPrice)) {
        errors.push(`Item #${index + 1} unit price must be a non-negative number`);
      }
    });
  }

  if (discount !== undefined && discount !== '' && !isNonNegativeNumber(discount)) {
    errors.push('Discount must be a non-negative number');
  }

  if (
    paymentMethod !== undefined &&
    !ALLOWED_PAYMENT_METHODS.includes(String(paymentMethod).toLowerCase())
  ) {
    errors.push(
      `Payment method must be one of: ${ALLOWED_PAYMENT_METHODS.join(', ')}`
    );
  }

  if (
    cashReceived !== undefined &&
    cashReceived !== '' &&
    !isNonNegativeNumber(cashReceived)
  ) {
    errors.push('Cash received must be a non-negative number');
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};
