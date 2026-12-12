import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../utils/ApiError.js';

const options = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(req, res, next) {
    next(new ApiError(429, 'Too many requests; try again later'));
  },
};

// In-memory, per-IP limits for a single backend instance.
export const authRateLimit = rateLimit({ ...options, limit: 20 });
export const sessionRateLimit = rateLimit({ ...options, limit: 120 });
export const passwordRateLimit = rateLimit({ ...options, limit: 10 });
export const avatarRateLimit = rateLimit({ ...options, limit: 10 });
