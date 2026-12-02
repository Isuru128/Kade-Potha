import ApiError from '../utils/ApiError.js';

const ALLOWED_PERIODS = ['today', 'week', 'month', 'year', 'all'];

export const validateReportQuery = (req, _res, next) => {
  const { period, limit } = req.query || {};
  const errors = [];

  if (period !== undefined && !ALLOWED_PERIODS.includes(String(period).toLowerCase())) {
    errors.push(`Period must be one of: ${ALLOWED_PERIODS.join(', ')}`);
  }

  if (limit !== undefined) {
    const parsedLimit = Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      errors.push('Limit must be an integer between 1 and 50');
    }
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};
