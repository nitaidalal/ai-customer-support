# Project context

## Completed scope

Phases 1 and 2 only: Express 5/ES modules, MongoDB startup, validated environment,
security/logging middleware, consistent JSON errors/responses, health route, owner
authentication, and profile management. No later-phase, frontend, or test code.
Services query Mongoose models directly; Express 5 needs no asyncHandler.

## Phase 2 file changes

Paths are relative to `backend/`.

| Created | Responsibility |
| --- | --- |
| `src/models/user.model.js` | Unique normalized email, private password, avatar, timestamps, internal authVersion |
| `src/models/authSession.model.js` | User, private refresh hash, version, expiration, TTL index |
| `src/controllers/auth.controller.js` | Auth HTTP responses and refresh cookies |
| `src/controllers/user.controller.js` | Profile/password/avatar HTTP responses |
| `src/services/auth.service.js` | bcrypt login/registration, sessions, atomic rotation, replay protection, logout |
| `src/services/user.service.js` | Name/password updates, consistent avatar updates and cleanup |
| `src/services/cloudinary.service.js` | Image uploads and best-effort deletion |
| `src/config/cloudinary.config.js` | Optional provider credentials and HTTPS URLs |
| `src/routes/auth.routes.js` | Register/login/refresh/logout with CSRF and rate limits |
| `src/routes/user.routes.js` | Authenticated profile routes and middleware |
| `src/middlewares/auth.middleware.js` | Bearer/session/version verification and cookie CSRF checks |
| `src/middlewares/validate.middleware.js` | Reusable strict Zod request validation |
| `src/middlewares/upload.middleware.js` | Multer limits, MIME and signature validation |
| `src/middlewares/rateLimit.middleware.js` | Per-IP in-memory authentication/resource limits |
| `src/validators/auth.validator.js` | Registration/login schemas and normalization |
| `src/validators/user.validator.js` | Name/password schemas |
| `src/utils/token.utils.js` | JWT issuance/verification, refresh hashing, cookie options |
| `docs/POSTMAN.md` | All requests, expected statuses, and token flow |

Modified: `package.json`, `package-lock.json`, `.env.example`, `src/app.js`,
`src/server.js`, `src/config/env.config.js`, `src/routes/index.js`,
`src/middlewares/error.middleware.js`, and this document.

## Dependencies and environment

Added bcrypt 6, jsonwebtoken 9, cookie-parser 1, Multer 2, Cloudinary 2,
express-rate-limit 8, file-type 22. Installation audit: zero vulnerabilities.
Existing Nodemon pin remains. Node >=22.18.0; verified with 22.18.0/npm 10.9.3.

| Variable | Requirement/default |
| --- | --- |
| `MONGODB_URI` | Required MongoDB URI including database name |
| `NODE_ENV` | development (default) or production |
| `PORT` | 1-65535; default 5000 |
| `CORS_ORIGIN` | One exact HTTP(S) origin; default http://localhost:5173; no trailing slash |
| `ACCESS_TOKEN_SECRET` | Required random secret, at least 32 trimmed characters |
| `REFRESH_TOKEN_SECRET` | Required independent secret, at least 32 trimmed characters; must differ |
| `ACCESS_TOKEN_TTL_MINUTES` | 1-30; default 15 |
| `REFRESH_TOKEN_TTL_DAYS` | 1-30; default 7, absolute lifetime including rotations |
| `COOKIE_SAME_SITE` | lax default, strict, or none; none requires production/Secure cookies |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional at startup; configure all three together for uploads |

Create `.env` from `.env.example` only if absent; existing private `.env` was not
overwritten. Generate each secret privately with Node crypto.randomBytes(48).
The credential-bearing URI found in `.env.example` was replaced with placeholders;
rotate that exposed Atlas password. Keep secrets in ignored `.env` files.

From `backend/`: `npm.cmd ci`, then `npm.cmd run dev`. Production: set
NODE_ENV=production, use `npm.cmd ci --omit=dev` and `npm.cmd start`, with HTTPS.
For cross-site HTTPS dashboard/API deployments use COOKIE_SAME_SITE=none.
Dotenv reads `.env` from the working directory; process environment takes precedence.
MongoDB and unique-email/TTL indexes initialize before HTTP starts.

## Contracts and decisions

See [POSTMAN.md](POSTMAN.md) for all nine endpoints, bodies, headers, and responses.

- Public user fields: _id, name, email, avatar, createdAt, updatedAt. Password,
  authVersion, and __v are omitted. Password hashing uses bcrypt cost 12; new
  passwords require 8 characters and at most 72 UTF-8 bytes; passwords are not trimmed.
- Access JWT is returned in JSON; refresh JWT is cookie-only. Secrets/audiences
  differ; verification restricts HS256 and validates issuer, type, IDs, and expiry.
  Protected requests also check an unexpired session and current credential version.
- Refresh hashes use SHA-256. Atomic hash replacement permits each credential once;
  replay deletes that session. Clients must serialize refreshes. Rotation does not
  extend session expiration; queries enforce expiration independently of TTL cleanup.
- Logout invalidates the current matching session. Password changes increment
  authVersion and delete old sessions; even overlapping logins receive invalid old
  credentials. All old access tokens become unusable; login is required again.
- Cookies are HttpOnly, host-only, path /api/v1/auth, Secure in production, lax by
  default. Local HTTP development disables Secure. All four auth endpoints require
  exact Origin=CORS_ORIGIN and X-CSRF-Protection: 1; CORS supports credentials.
  The required custom header and origin validation prevent browser CSRF.
- Limits per IP/15 minutes: register+login 20, refresh+logout 120, password 10,
  avatar mutations 10. In-memory only, reset on restart; deployment proxy trust
  must be reviewed before relying on client IPs behind a proxy.
- Avatar: one avatar multipart field, no text fields, JPEG/PNG/WebP with matching
  signature/MIME, maximum 2 MB. Cloudinary decodes and stores a JPEG limited to
  512x512 under a server-generated UUID. Replacement commits a conditional DB
  update before deleting the previous image. Losing concurrent uploads are cleaned
  up. Failed writes are re-read before deleting a possibly committed new image.
- Avatar removal detaches the DB reference first. Cloudinary deletion is best-effort;
  provider outages/ambiguous writes may leave orphan assets. Safe asset IDs are logged
  for manual cleanup. No distributed transaction, background worker, or queue exists.
- Auth/profile responses use no-store. Logs omit query strings, headers, cookies,
  passwords, bodies, and raw provider/DB errors. JSON/form bodies retain the 16 KB limit.

## Actual manual checks — 2026-12-12

One-off curl commands and database inspection used synthetic accounts, ephemeral
test secrets, temporary MongoDB 8.0 at 127.0.0.1:27028/phase2_manual, API port 5051.
No test files/frameworks were created. No real Atlas credentials were used.

| Check | Actual result |
| --- | --- |
| Every source file, node --check | Exit 0 |
| Startup/health | Connected before listening; GET health 200 |
| Registration, normalized duplicates | 201 with lowercase/trimmed email; duplicate 409 |
| Stored hashes/indexes | bcrypt and SHA-256 checks true; unique-email and TTL indexes present |
| Public fields/cookies/JWT | Password/version omitted; no refresh in JSON; HttpOnly/Path/Lax correct; local Secure absent; access lifetime 900 seconds |
| Login/current user/name update | 200; wrong password/missing Bearer 401; invalid/extra fields 400 |
| Owner isolation/token tampering | Second owner received own profile; tampered token/refresh-as-access 401 |
| CSRF and missing cookie | Missing/untrusted headers 403; missing refresh cookie 401 |
| Rotation/replay | 200 with changed cookie; replay 401; rotated cookie/access then rejected; independent session survived |
| Logout | 200, then its access/refresh rejected; no-cookie logout 200 |
| Password change | Wrong current password 401; same new password 400; valid change 200 with cleared cookie |
| Password revocation | Both old sessions rejected; old-password login 401, new-password login 200; other owner unaffected; old-version sessions absent |
| DB expiration | Manually expired synthetic session rejected access and refresh before TTL cleanup |
| Upload boundaries | Missing/wrong field 400; unsupported/spoofed/mismatched content 415; oversized file 413 |
| Avatar without provider configuration | Valid PNG signature reached service, returned 503; empty-avatar removal 200 |
| Rate limiting | Repeated logins reached JSON 429 with Retry-After |
| Environment validation | Short/matching secrets, insecure SameSite=None, partial Cloudinary exited 1; valid dev/prod configs exited 0 |

## Limitations and unverified checks

- Atlas and live Cloudinary were not run; Cloudinary credentials are absent.
  Successful upload/replacement/remote deletion and provider/DB recovery paths
  remain unverified against the provider. Postman UI was not run; curl equivalents were.
- The extra production-cookie/concurrent-refresh command was rejected. Production
  cookie headers, concurrent rotation, and signed expired-JWT HTTP calls remain
  unverified. OS shutdown/listen-error paths were not directly verified.
- The health handler was edited before Phase 2 and always reports database connected.
  That user change was preserved; health is not currently a DB readiness check.
- Temporary DB files are outside the project at
  %TEMP%/ai-support-phase2-3cff459bc6b54e9fbe90b0861dc051ca. Earlier Phase 1 temp files
  may also remain because cleanup was rejected. Temporary processes are stopped
  separately after verification; no real database data was changed.
- Only Phase 2 was implemented; no subsequent phase or frontend work started.
