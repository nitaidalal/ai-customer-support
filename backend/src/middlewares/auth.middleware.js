import { env } from '../config/env.config.js';
import { User } from '../models/user.model.js';
import { AuthSession } from '../models/authSession.model.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/token.utils.js';

export async function authenticate(req, res, next) {
  const authorization = req.get('Authorization');
  if (!authorization || !/^Bearer \S+$/.test(authorization)) {
    throw new ApiError(401, 'A Bearer access token is required');
  }

  const payload = verifyAccessToken(authorization.slice(7));
  const [user, session] = await Promise.all([
    User.findById(payload.sub).select('+authVersion'),
    AuthSession.findOne({
      _id: payload.sid,
      userId: payload.sub,
      authVersion: payload.version,
      expiresAt: { $gt: new Date() },
    }),
  ]);

  if (!user || !session || user.authVersion !== payload.version) {
    throw new ApiError(401, 'Session is no longer valid; please log in again');
  }

  req.user = user;
  next();
}

export function protectCookieRequest(req, res, next) {
  // Enforced for login/register too, preventing login CSRF. Postman must send both headers.
  if (req.get('Origin') !== env.CORS_ORIGIN || req.get('X-CSRF-Protection') !== '1') {
    throw new ApiError(403, 'Trusted Origin and X-CSRF-Protection: 1 are required');
  }
  next();
}
