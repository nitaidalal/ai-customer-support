# Phase 2: Postman requests

Configure `.env` per [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), then run
`npm.cmd run dev` from `backend/`. Two independent JWT secrets and MongoDB are
required. Cloudinary credentials are needed for actual photo uploads.

Postman variables: `baseUrl=http://localhost:5000/api/v1`,
`origin=http://localhost:5173` (exact CORS_ORIGIN), and `accessToken` copied from
the latest registration/login/refresh response. Keep Postman's cookie jar enabled.

All `/auth/*` requests use No Auth and these two required headers, including Postman:

```text
Origin: {{origin}}
X-CSRF-Protection: 1
```

JSON bodies: Body > raw > JSON, Content-Type: application/json.
All `/users/*` requests: Authorization > Bearer Token > {{accessToken}}.
All example credentials below are synthetic.

| Method and URL | Body | Expected result |
| --- | --- | --- |
| POST {{baseUrl}}/auth/register | JSON: {"name":"Demo Owner","email":"owner@example.com","password":"ExamplePass!123"} | 201 Account created; data.user, data.accessToken, data.accessTokenExpiresIn; refresh cookie set |
| POST {{baseUrl}}/auth/login | JSON: {"email":"owner@example.com","password":"ExamplePass!123"} | 200 Logged in; same data shape; new session/cookie |
| POST {{baseUrl}}/auth/refresh | No body; saved refresh cookie | 200 Session refreshed; new access token and rotated cookie |
| GET {{baseUrl}}/users/me | None | 200 Current user retrieved; data.user |
| PATCH {{baseUrl}}/users/me | JSON: {"name":"Updated Owner"} | 200 Profile updated; data.user |
| PATCH {{baseUrl}}/users/me/password | JSON: {"currentPassword":"ExamplePass!123","newPassword":"ChangedPass!456"} | 200 Password changed; please log in again; data null; cookie cleared; all old sessions invalid |
| PATCH {{baseUrl}}/users/me/avatar | Body > form-data: one key avatar, type File, select JPEG/PNG/WebP <=2 MB | 200 Profile photo updated; data.user.avatar.url and publicId |
| DELETE {{baseUrl}}/users/me/avatar | None | 200 Profile photo removed; empty avatar fields; also succeeds if already empty |
| POST {{baseUrl}}/auth/logout | No body; saved refresh cookie | 200 Logged out; data null; cookie cleared; matching session invalidated |

For JSON requests, paste the exact body from the table into the raw JSON editor.
For uploads do not set Content-Type manually; Postman generates the multipart
boundary. Do not add text fields. Use the same upload request to replace a photo.
Clients cannot supply image URLs/public IDs. Stored photos are JPEGs limited to
512x512. Remote cleanup failures may require manual deletion of logged orphan assets.

Public user data includes _id, name, email, avatar {url, publicId}, createdAt,
updatedAt. Password hashes and internal authVersion are never returned.

Common error expectations:

- 400: invalid/extra JSON fields, empty name, short password, unchanged new password,
  missing upload, wrong multipart field. Names are trimmed and 1-100 characters.
  New passwords require 8 characters and at most 72 UTF-8 bytes; passwords are not trimmed.
- 401: wrong login/current password, missing/invalid/revoked/expired access or refresh
  credential. Invalid refresh clears the cookie; log in again.
- 403: auth request lacks the exact trusted Origin or X-CSRF-Protection: 1.
- 409: duplicate normalized email or concurrent profile-photo/password update.
- 413: avatar exceeds 2 MB (or ordinary JSON/form body exceeds 16 KB).
- 415: unsupported or spoofed image content, including MIME/signature mismatch.
- 429: authentication/resource rate limit reached; inspect Retry-After.
- 502: provider upload failed. 503: Cloudinary credentials are not configured.

Success envelopes contain success, statusCode, message, data. Errors use
success=false, data=null, plus errors. Responses are not cached.

## Token flow

1. Registration/login creates an AuthSession and returns a 15-minute access JWT.
   Copy data.accessToken into the Postman accessToken variable. The future dashboard
   should keep access tokens in memory and send them as Bearer authorization.
2. A 7-day refresh JWT is saved only as an HTTP-only cookie. Postman sends it
   automatically for /api/v1/auth. Do not put refresh tokens in URLs, JSON, or Bearer headers.
3. Refresh sends that cookie plus both required headers. Replace accessToken with
   the new returned value. Rotation changes the credential, not the session's
   original expiry. MongoDB stores only a SHA-256 refresh hash.
4. Replaying an old refresh credential revokes the session. Serialize refresh calls;
   concurrent refreshes can require a fresh login. Missing/expired/revoked refresh: 401.
5. Logout ends the current session; other login sessions remain valid. Password
   change ends all old sessions. Discard access tokens after either action and
   log in again when needed. Missing-cookie logout is idempotent.

The cookie is HttpOnly, host-only, path /api/v1/auth, SameSite=Lax by default.
Secure is enabled in production; use HTTPS. For cross-site HTTPS deployments set
COOKIE_SAME_SITE=none. Future browser calls that need cookies must use
credentials: include. Cookie requests still require Origin/custom-header checks.
The user endpoints authenticate using Bearer tokens instead of cookies.

Manual checks used curl against local MongoDB; Postman UI and live Cloudinary
were not executed. Actual results and unverified cases are in PROJECT_CONTEXT.md.
