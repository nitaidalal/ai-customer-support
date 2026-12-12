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
