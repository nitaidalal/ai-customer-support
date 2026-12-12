import { ApiError } from '../utils/ApiError.js';

export function notFound(req, res, next) {
  next(new ApiError(404, 'Route not found'));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = 500;
  let message = 'Internal server error';
  let errors = [];

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON body';
  } else if (error.status >= 400 && error.status < 500) {
    // Body-parser errors can contain request data, so use a safe message.
    statusCode = error.status;
    message = statusCode === 413 ? 'Request body too large' : 'Invalid request body';
  }

  if (statusCode >= 500) {
    console.error(`Request failed with status ${statusCode}`);
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    data: null,
    errors,
  });
}
