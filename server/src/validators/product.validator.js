import ApiError from '../utils/ApiError.js';

const BARCODE_VALUE_REGEX = /^[A-Za-z0-9\-.$+/%]{3,64}$/;

const isNonNegativeNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0;
};

export const validateCreateProduct = (req, _res, next) => {
  const {
    name,
    barcode,
    sellingPrice,
    costPrice,
    stock,
    lowStockThreshold,
  } = req.body || {};

  const errors = [];

  if (!name || typeof name !== 'string' || !name.trim()) {
    errors.push('Please enter the product name.');
  }

  if (barcode !== undefined && barcode !== null && String(barcode).trim() !== '') {
    if (!BARCODE_VALUE_REGEX.test(String(barcode).trim())) {
      errors.push('Please enter a valid barcode (at least 3 letters or numbers).');
    }
  }

  if (sellingPrice === undefined || sellingPrice === null || sellingPrice === '') {
    errors.push('Please enter the selling price.');
  } else if (!isNonNegativeNumber(sellingPrice)) {
    errors.push('Selling price cannot be negative.');
  }

  if (costPrice !== undefined && costPrice !== '' && !isNonNegativeNumber(costPrice)) {
    errors.push('Cost price cannot be negative.');
  }

  if (stock !== undefined && stock !== '' && !isNonNegativeNumber(stock)) {
    errors.push('Stock quantity cannot be negative.');
  }

  if (
    lowStockThreshold !== undefined &&
    lowStockThreshold !== '' &&
    !isNonNegativeNumber(lowStockThreshold)
  ) {
    errors.push('Low stock alert level cannot be negative.');
  }

  const { packSize } = req.body || {};
  if (packSize !== undefined && packSize !== '') {
    const parsedPack = Number(packSize);
    if (!Number.isFinite(parsedPack) || parsedPack < 1) {
      errors.push('Pack size must be at least 1.');
    }
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};

export const validateUpdateProduct = (req, _res, next) => {
  const {
    name,
    barcode,
    sellingPrice,
    costPrice,
    stock,
    lowStockThreshold,
  } = req.body || {};

  const errors = [];

  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    errors.push('Please enter the product name.');
  }

  if (barcode !== undefined && barcode !== null && String(barcode).trim() !== '') {
    if (!BARCODE_VALUE_REGEX.test(String(barcode).trim())) {
      errors.push('Please enter a valid barcode (at least 3 letters or numbers).');
    }
  }

  if (sellingPrice !== undefined && !isNonNegativeNumber(sellingPrice)) {
    errors.push('Selling price cannot be negative.');
  }

  if (costPrice !== undefined && !isNonNegativeNumber(costPrice)) {
    errors.push('Cost price cannot be negative.');
  }

  if (stock !== undefined && !isNonNegativeNumber(stock)) {
    errors.push('Stock quantity cannot be negative.');
  }

  if (lowStockThreshold !== undefined && !isNonNegativeNumber(lowStockThreshold)) {
    errors.push('Low stock alert level cannot be negative.');
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};

export const validateAdjustStock = (req, _res, next) => {
  const { adjustment, stock } = req.body || {};

  if (adjustment === undefined && stock === undefined) {
    return next(new ApiError(400, 'Please enter the new stock quantity.'));
  }

  if (adjustment !== undefined && !Number.isFinite(Number(adjustment))) {
    return next(new ApiError(400, 'Please enter a valid stock adjustment number.'));
  }

  if (stock !== undefined && !isNonNegativeNumber(stock)) {
    return next(new ApiError(400, 'Stock quantity cannot be negative.'));
  }

  next();
};
