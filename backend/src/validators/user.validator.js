import { z } from 'zod';
import { nameSchema, passwordSchema } from './auth.validator.js';

export const updateUserSchema = z.strictObject({ name: nameSchema });

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(72).refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must be at most 72 UTF-8 bytes',
  ),
  newPassword: passwordSchema,
}).refine((value) => value.currentPassword !== value.newPassword, {
  path: ['newPassword'],
  message: 'New password must differ from the current password',
});
