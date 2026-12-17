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
    errors.push('Please add at least one item before completing the bill.');
  } else {
    items.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Item #${index + 1} has missing details. Please check your cart.`);
        return;
      }
      if (!item.name || typeof item.name !== 'string' || !item.name.trim()) {
        errors.push(`Please enter a name for item #${index + 1}.`);
      }
      const qty = Number(item.qty);
      if (!Number.isFinite(qty) || qty <= 0) {
        errors.push(`Quantity for item #${index + 1} must be more than 0.`);
      }
      if (!isNonNegativeNumber(item.unitPrice)) {
        errors.push(`Price for item #${index + 1} cannot be negative.`);
      }
    });
  }

  if (discount !== undefined && discount !== '' && !isNonNegativeNumber(discount)) {
    errors.push('Discount cannot be negative.');
  }

  if (
    paymentMethod !== undefined &&
    !ALLOWED_PAYMENT_METHODS.includes(String(paymentMethod).toLowerCase())
  ) {
    errors.push(
      'Please choose a valid payment method (Cash, Card, Bank Transfer, or Credit).'
    );
  }

  if (
    cashReceived !== undefined &&
    cashReceived !== '' &&
    !isNonNegativeNumber(cashReceived)
  ) {
    errors.push('Cash received cannot be negative.');
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};
