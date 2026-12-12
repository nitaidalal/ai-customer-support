import { ApiError } from '../utils/ApiError.js';

export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      // Do not return validator messages that could echo passwords or input.
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: 'Invalid or unexpected field',
      }));
      return next(new ApiError(400, 'Request validation failed', errors));
    }
    req.body = result.data;
    next();
  };
}
