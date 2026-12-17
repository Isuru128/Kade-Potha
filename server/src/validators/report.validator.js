import ApiError from '../utils/ApiError.js';

const ALLOWED_PERIODS = ['today', 'week', 'month', 'year', 'all'];

export const validateReportQuery = (req, _res, next) => {
  const { period, limit } = req.query || {};
  const errors = [];

  if (period !== undefined && !ALLOWED_PERIODS.includes(String(period).toLowerCase())) {
    errors.push('Please select a valid report period.');
  }

  if (limit !== undefined) {
    const parsedLimit = Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      errors.push('Please choose a valid number of items to display.');
    }
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};
