import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { protectCookieRequest } from '../middlewares/auth.middleware.js';
import { authRateLimit, sessionRateLimit } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { registerSchema, loginSchema } from '../validators/auth.validator.js';

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/register', authRateLimit, protectCookieRequest, validate(registerSchema), authController.register);
router.post('/login', authRateLimit, protectCookieRequest, validate(loginSchema), authController.login);
router.post('/refresh', sessionRateLimit, protectCookieRequest, authController.refresh);
router.post('/logout', sessionRateLimit, protectCookieRequest, authController.logout);

export default router;
