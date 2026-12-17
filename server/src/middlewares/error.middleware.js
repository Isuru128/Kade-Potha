import ApiError from '../utils/ApiError.js';

const DUPLICATE_FIELD_MESSAGES = {
  email: 'This email address is already registered to another account.',
  phone: 'This phone number is already registered to another account.',
  barcode: 'This barcode is already assigned to another product.',
  code: 'This item code is already used by another product.',
  supplierCode: 'This supplier code is already in use.',
  billNumber: 'This bill number already exists. Please try saving again.',
};

const cleanValidationMessage = (rawMessage) => {
  if (!rawMessage || typeof rawMessage !== 'string') {
    return 'Please check the entered details and try again.';
  }
  if (/^(Path `|Cast to |Validator failed)/.test(rawMessage)) {
    return 'Please check the entered details and try again.';
  }
  return rawMessage;
};

const errorMiddleware = (err, _req, res, _next) => {
  const isKnownApiError = err instanceof ApiError;
  let statusCode = err.statusCode || 500;
  let message = isKnownApiError
    ? err.message
    : 'Something went wrong on our side. Please try again in a moment.';
  let errors = err.errors || [];

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((e) => cleanValidationMessage(e.message));
    message = errors[0] || 'Please check the entered details and try again.';
  }

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'The requested record could not be found. Please refresh and try again.';
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || '';
    message =
      DUPLICATE_FIELD_MESSAGES[field] ||
      'This entry already exists. Please use a different value.';
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Your session is no longer valid. Please sign in again.';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Your session has expired. Please sign in again.';
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
};

export default errorMiddleware;
