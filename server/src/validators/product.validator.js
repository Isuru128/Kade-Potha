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
    errors.push('Product name is required');
  }

  if (barcode !== undefined && barcode !== null && String(barcode).trim() !== '') {
    if (!BARCODE_VALUE_REGEX.test(String(barcode).trim())) {
      errors.push('Barcode contains invalid characters or length');
    }
  }

  if (sellingPrice === undefined || sellingPrice === null || sellingPrice === '') {
    errors.push('Selling price is required');
  } else if (!isNonNegativeNumber(sellingPrice)) {
    errors.push('Selling price must be a non-negative number');
  }

  if (costPrice !== undefined && costPrice !== '' && !isNonNegativeNumber(costPrice)) {
    errors.push('Cost price must be a non-negative number');
  }

  if (stock !== undefined && stock !== '' && !isNonNegativeNumber(stock)) {
    errors.push('Stock quantity must be a non-negative number');
  }

  if (
    lowStockThreshold !== undefined &&
    lowStockThreshold !== '' &&
    !isNonNegativeNumber(lowStockThreshold)
  ) {
    errors.push('Low stock threshold must be a non-negative number');
  }

  const { packSize } = req.body || {};
  if (packSize !== undefined && packSize !== '') {
    const parsedPack = Number(packSize);
    if (!Number.isFinite(parsedPack) || parsedPack < 1) {
      errors.push('Pack size must be at least 1');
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
    errors.push('Product name cannot be empty');
  }

  if (barcode !== undefined && barcode !== null && String(barcode).trim() !== '') {
    if (!BARCODE_VALUE_REGEX.test(String(barcode).trim())) {
      errors.push('Barcode contains invalid characters or length');
    }
  }

  if (sellingPrice !== undefined && !isNonNegativeNumber(sellingPrice)) {
    errors.push('Selling price must be a non-negative number');
  }

  if (costPrice !== undefined && !isNonNegativeNumber(costPrice)) {
    errors.push('Cost price must be a non-negative number');
  }

  if (stock !== undefined && !isNonNegativeNumber(stock)) {
    errors.push('Stock quantity must be a non-negative number');
  }

  if (lowStockThreshold !== undefined && !isNonNegativeNumber(lowStockThreshold)) {
    errors.push('Low stock threshold must be a non-negative number');
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};

export const validateAdjustStock = (req, _res, next) => {
  const { adjustment, stock } = req.body || {};

  if (adjustment === undefined && stock === undefined) {
    return next(new ApiError(400, 'Provide either adjustment or stock value'));
  }

  if (adjustment !== undefined && !Number.isFinite(Number(adjustment))) {
    return next(new ApiError(400, 'Adjustment must be a valid number'));
  }

  if (stock !== undefined && !isNonNegativeNumber(stock)) {
    return next(new ApiError(400, 'Stock must be a non-negative number'));
  }

  next();
};
