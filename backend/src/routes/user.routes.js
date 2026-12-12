import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { uploadAvatar, validateAvatar } from '../middlewares/upload.middleware.js';
import { passwordRateLimit, avatarRateLimit } from '../middlewares/rateLimit.middleware.js';
import { updateUserSchema, changePasswordSchema } from '../validators/user.validator.js';

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.use(authenticate);

router.get('/me', userController.getMe);
router.patch('/me', validate(updateUserSchema), userController.updateMe);
router.patch('/me/password', passwordRateLimit, validate(changePasswordSchema), userController.changePassword);
router.patch('/me/avatar', avatarRateLimit, uploadAvatar, validateAvatar, userController.replaceAvatar);
router.delete('/me/avatar', avatarRateLimit, userController.removeAvatar);

export default router;
