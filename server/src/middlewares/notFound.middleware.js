import ApiError from '../utils/ApiError.js';

const notFoundMiddleware = (_req, _res, next) => {
  next(
    new ApiError(
      404,
      'This feature is currently unavailable. Please update or restart the app and try again.'
    )
  );
};

export default notFoundMiddleware;
