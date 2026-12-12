import * as authService from '../services/auth.service.js';
import { env } from '../config/env.config.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { refreshCookieName, refreshCookieOptions } from '../utils/token.utils.js';

function sendSession(res, statusCode, message, result) {
  res.cookie(refreshCookieName, result.refreshToken, {
    ...refreshCookieOptions,
    maxAge: Math.max(0, result.expiresAt.getTime() - Date.now()),
  });
  res.status(statusCode).json(new ApiResponse(statusCode, {
    user: result.user,
    accessToken: result.accessToken,
    accessTokenExpiresIn: env.ACCESS_TOKEN_TTL_MINUTES * 60,
  }, message));
}

export async function register(req, res) {
  const result = await authService.register(req.body);
  sendSession(res, 201, 'Account created', result);
}

export async function login(req, res) {
  const result = await authService.login(req.body);
  sendSession(res, 200, 'Logged in', result);
}

export async function refresh(req, res) {
  try {
    const result = await authService.refresh(req.cookies[refreshCookieName]);
    sendSession(res, 200, 'Session refreshed', result);
  } catch (error) {
    if (error.statusCode === 401) res.clearCookie(refreshCookieName, refreshCookieOptions);
    throw error;
  }
}

export async function logout(req, res) {
  res.clearCookie(refreshCookieName, refreshCookieOptions);
  await authService.logout(req.cookies[refreshCookieName]);
  res.status(200).json(new ApiResponse(200, null, 'Logged out'));
}
