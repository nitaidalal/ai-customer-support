import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

function isHttpOrigin(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
  } catch {
    return false;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().trim().regex(
    /^mongodb(?:\+srv)?:\/\/[^\s]+$/,
    'Must be a MongoDB connection string beginning with mongodb:// or mongodb+srv://',
  ),
  CORS_ORIGIN: z.string().trim().refine(
    isHttpOrigin,
    'Must be an exact HTTP(S) origin with no path, credentials, or trailing slash',
  ).default('http://localhost:5173'),
  ACCESS_TOKEN_SECRET: z.string().trim().min(32),
  REFRESH_TOKEN_SECRET: z.string().trim().min(32),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(30).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  CLOUDINARY_CLOUD_NAME: z.string().trim().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().trim().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().trim().min(1).optional(),
}).superRefine((values, context) => {
  if (values.ACCESS_TOKEN_SECRET === values.REFRESH_TOKEN_SECRET) {
    context.addIssue({ code: 'custom', path: ['REFRESH_TOKEN_SECRET'], message: 'Must differ from ACCESS_TOKEN_SECRET' });
  }
  if (values.COOKIE_SAME_SITE === 'none' && values.NODE_ENV !== 'production') {
    context.addIssue({ code: 'custom', path: ['COOKIE_SAME_SITE'], message: 'none requires production HTTPS and Secure cookies' });
  }
  const cloudinaryValues = [values.CLOUDINARY_CLOUD_NAME, values.CLOUDINARY_API_KEY, values.CLOUDINARY_API_SECRET];
  if (cloudinaryValues.some(Boolean) && !cloudinaryValues.every(Boolean)) {
    context.addIssue({ code: 'custom', path: ['CLOUDINARY_CLOUD_NAME'], message: 'Configure all three Cloudinary variables together' });
  }
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  // Report variable names and validation messages, never their values.
  const details = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = result.data;
