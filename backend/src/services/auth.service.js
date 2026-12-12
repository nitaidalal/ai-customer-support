import bcrypt from 'bcrypt';
import { env } from '../config/env.config.js';
import { User } from '../models/user.model.js';
import { AuthSession } from '../models/authSession.model.js';
import { ApiError } from '../utils/ApiError.js';
import { createAccessToken, createRefreshToken, hashRefreshToken, verifyRefreshToken } from '../utils/token.utils.js';

async function createSession(user) {
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  const session = new AuthSession({ userId: user._id, authVersion: user.authVersion, expiresAt });
  const refreshToken = createRefreshToken(user, session._id, expiresAt);
  session.refreshTokenHash = hashRefreshToken(refreshToken);
  await session.save();

  return { user, accessToken: createAccessToken(user, session._id), refreshToken, expiresAt };
}

export async function register({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, password: passwordHash });
  return createSession(user);
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password +authVersion');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  return createSession(user);
}

export async function refresh(token) {
  const payload = verifyRefreshToken(token);
  const session = await AuthSession.findOne({
    _id: payload.sid,
    userId: payload.sub,
    authVersion: payload.version,
    expiresAt: { $gt: new Date() },
  });
  if (!session) throw new ApiError(401, 'Session is no longer valid; please log in again');

  const user = await User.findById(payload.sub).select('+authVersion');
  if (!user || user.authVersion !== payload.version) {
    await AuthSession.deleteOne({ _id: session._id });
    throw new ApiError(401, 'Session is no longer valid; please log in again');
  }

  // Keep the original absolute expiration; rotating does not extend the session.
  const refreshToken = createRefreshToken(user, session._id, session.expiresAt);
  const rotated = await AuthSession.findOneAndUpdate({
    _id: session._id,
    refreshTokenHash: hashRefreshToken(token),
    authVersion: payload.version,
    expiresAt: { $gt: new Date() },
  }, { $set: { refreshTokenHash: hashRefreshToken(refreshToken) } });

  if (!rotated) {
    // A signed, previously used credential indicates replay: revoke this session.
    await AuthSession.deleteOne({ _id: session._id });
    throw new ApiError(401, 'Refresh token was reused; please log in again');
  }

  return { user, accessToken: createAccessToken(user, session._id), refreshToken, expiresAt: session.expiresAt };
}

export async function logout(token) {
  if (!token) return;
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch (error) {
    if (error.statusCode === 401) return;
    throw error;
  }
  await AuthSession.deleteOne({
    _id: payload.sid,
    userId: payload.sub,
    refreshTokenHash: hashRefreshToken(token),
  });
}
