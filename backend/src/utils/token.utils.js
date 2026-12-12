import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.config.js';
import { ApiError } from './ApiError.js';

export const refreshCookieName = 'refreshToken';
export const refreshCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.COOKIE_SAME_SITE,
  path: '/api/v1/auth',
};

export function createAccessToken(user, sessionId) {
  return jwt.sign({ sid: String(sessionId), version: user.authVersion, type: 'access' }, env.ACCESS_TOKEN_SECRET, {
    algorithm: 'HS256',
    subject: String(user._id),
    issuer: 'ai-customer-support',
    audience: 'owner-access',
    expiresIn: env.ACCESS_TOKEN_TTL_MINUTES * 60,
  });
}

export function createRefreshToken(user, sessionId, expiresAt) {
  return jwt.sign({
    sid: String(sessionId),
    version: user.authVersion,
    type: 'refresh',
    exp: Math.floor(expiresAt.getTime() / 1000),
  }, env.REFRESH_TOKEN_SECRET, {
    algorithm: 'HS256',
    subject: String(user._id),
    issuer: 'ai-customer-support',
    audience: 'owner-refresh',
    jwtid: randomUUID(),
  });
}

export function hashRefreshToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function verifyToken(token, secret, type) {
  try {
    if (typeof token !== 'string' || token.length > 4096) throw new Error();
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: 'ai-customer-support',
      audience: `owner-${type}`,
    });
    if (payload.type !== type || !/^[a-f\d]{24}$/i.test(payload.sub)
      || !/^[a-f\d]{24}$/i.test(payload.sid) || !Number.isInteger(payload.version)
      || payload.version < 0 || !Number.isInteger(payload.exp)) {
      throw new Error();
    }
    return payload;
  } catch {
    throw new ApiError(401, `Invalid or expired ${type} token`);
  }
}

export function verifyAccessToken(token) {
  return verifyToken(token, env.ACCESS_TOKEN_SECRET, 'access');
}

export function verifyRefreshToken(token) {
  return verifyToken(token, env.REFRESH_TOKEN_SECRET, 'refresh');
}
