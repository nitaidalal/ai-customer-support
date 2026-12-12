# Project context

## Completed scope

Phase 1 only: JavaScript ES modules, Express 5, Mongoose connectivity, dotenv/Zod
environment validation, Helmet, single-origin CORS, Morgan, bounded JSON/form
parsing, shared response/error utilities, centralized errors, a JSON 404 handler,
and a database-aware health endpoint. MongoDB connects before HTTP listening.
Startup failures exit with code 1. SIGINT/SIGTERM handlers close HTTP connections
and disconnect Mongoose, with a 10-second shutdown deadline.

No models, authentication, AI services, frontend, widget, or automated tests exist.
Express 5 handles rejected async route promises; no asyncHandler is needed.

## Files

All paths below are relative to `backend/`.

| File | Responsibility |
| --- | --- |
| `package.json` | ES modules, Node requirement, dependencies, dev/start scripts |
| `package-lock.json` | Reproducible resolved dependency versions; commit this file |
| `.gitignore` | Excludes installed packages, private environment files, and logs |
| `.env.example` | Documents phase-specific configuration without real credentials |
| `src/app.js` | Configures middleware, mounts routes, and registers error handlers |
| `src/server.js` | Connects before listening; handles startup, listen errors, and shutdown |
| `src/config/db.config.js` | Opens Mongoose connection with a 10-second server-selection timeout |
| `src/config/env.config.js` | Loads `.env`, validates configuration, exports parsed values |
| `src/routes/index.js` | Defines `GET /api/v1/health` |
| `src/middlewares/error.middleware.js` | JSON 404 and centralized error responses |
| `src/utils/ApiError.js` | Error with HTTP status and optional error details |
| `src/utils/ApiResponse.js` | Consistent success response envelope |
| `docs/PROJECT_CONTEXT.md` | Implemented scope, setup, API contract, and verification record |

## Dependencies and environment

Runtime: Express 5, Mongoose 9, dotenv, cors, helmet, morgan, Zod 4.
Development: Nodemon, pinned to `3.1.11` because npm audit flagged the minimatch
dependency in `3.1.14`. The installation audit after the pin reported zero
vulnerabilities. Exact resolved versions are in `package-lock.json`.

Node requirement: `>=22.18.0`; verified using Node `22.18.0` and npm `10.9.3`.

| Variable | Requirement/default |
| --- | --- |
| `NODE_ENV` | `development` (default) or `production` |
| `PORT` | Integer 1-65535; default `5000` |
| `MONGODB_URI` | Required nonempty `mongodb://` or `mongodb+srv://` connection string, without whitespace |
| `CORS_ORIGIN` | One exact HTTP(S) origin; default `http://localhost:5173`; no wildcard, path, credentials, or trailing slash |

From the project root, in PowerShell:

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `.env`: replace the Atlas URI placeholders with your cluster hostname,
database user, password, and database name. URL-encode special characters in
credentials. Configure Atlas network access to permit the backend's connection
and ensure the database user has access to the selected database. Never commit
`.env` or share the connection string.

```powershell
npm.cmd ci
npm.cmd run dev
```

For production, set `NODE_ENV=production` in the deployment environment (or local
`.env`), install with `npm.cmd ci --omit=dev`, and run `npm.cmd start`.
`start` uses plain Node; `dev` uses Nodemon. On shells without PowerShell's script
execution restriction, `npm` can be used instead of `npm.cmd`.
Run commands from `backend/` so dotenv finds `.env`. Existing process environment
variables take precedence over `.env` values.

## API and manual requests

In Postman, create a GET request to `http://localhost:5000/api/v1/health`, leave
authorization set to **No Auth**, leave the body empty, and click **Send**. With
MongoDB connected, expect HTTP `200` and:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Service is healthy",
  "data": { "status": "ok", "database": "connected" }
}
```

Equivalent curl request:

```powershell
curl.exe -i http://localhost:5000/api/v1/health
```

The health response uses `Cache-Control: no-store`. Once Mongoose detects a lost
database connection, health returns `503` with `success: false`, `statusCode: 503`,
`message: "Database connection unavailable"`, `data: null`, and `errors: []`.
It checks Mongoose's connection state, not a fresh database ping.

Additional manual requests (Postman can use the same methods, URLs, and bodies):

```powershell
# Expect 404 with "Route not found".
curl.exe -i http://localhost:5000/api/v1/missing

# Expect 400 with "Invalid JSON body" (Body > raw > JSON in Postman).
curl.exe -i -X POST http://localhost:5000/api/v1/health -H 'Content-Type: application/json' --data-binary '{invalid}'

# Expect 413 with "Request body too large".
('{"text":"' + ('a' * 17000) + '"}') | curl.exe -i -X POST http://localhost:5000/api/v1/health -H 'Content-Type: application/json' --data-binary '@-'

# Expect Access-Control-Allow-Origin: http://localhost:5173.
curl.exe -i http://localhost:5000/api/v1/health -H 'Origin: http://localhost:5173'
```

All error responses contain `success: false`, `statusCode`, `message`, `data: null`,
and `errors` (an empty array unless explicitly populated). Unknown server errors
use `500` / `Internal server error`; no raw stack or request body is returned.

## Actual verification (2026-12-12)

Manual shell/curl checks used a temporary local MongoDB 8.0 instance bound to
`127.0.0.1:27028`, a synthetic `phase1_manual` database, and API ports `5051`
(production) and `5053` (development). Substitute these ports when reproducing
that session; the documented default remains `5000`.

| Check | Observed result |
| --- | --- |
| `node --check` for every source file | All files exited 0 |
| `npm.cmd start`, production | MongoDB connected, then server listened on 5051 |
| `npm.cmd run dev`, development | Nodemon 3.1.11 started app; database connected, then listened on 5053 |
| GET health, both scripts | 200; exact success body documented above |
| GET unknown route | 404; `Route not found` JSON |
| POST malformed JSON | 400; `Invalid JSON body` JSON |
| POST JSON exceeding 16 KB | 413; `Request body too large` JSON |
| Missing `MONGODB_URI` | Startup exited 1 with variable-specific validation error |
| Invalid `PORT` and wildcard `CORS_ORIGIN` | Startup exited 1 and identified both invalid variables |
| Allowed and unrelated Origin headers | Fixed configured allow-origin header; unrelated origin was not reflected |
| Security headers | Helmet headers present; `X-Powered-By` absent |
| Stop temporary MongoDB after successful startup | Health changed to 503 with documented JSON |
| Start with unreachable MongoDB on port 27028 | Startup exited 1 with safe connection-failure message; API port 5052 was unavailable |
| Dependency installation audit after Nodemon pin | Zero vulnerabilities reported |
| Cleanup | Temporary MongoDB and both API processes stopped; API ports 5051-5053 unavailable |

## Limits and unverified behavior

- Atlas connectivity was not run: no real Atlas URI or credentials were provided.
- Postman UI was not run; equivalent curl requests were executed.
- Cleanup of the temporary database directory was rejected. Its files remain at
  `%TEMP%\ai-support-phase1-2e7240d994bc444994cea0a991398c4f`, outside the project;
  the temporary database and API processes are stopped.
- OS signal-based graceful shutdown and HTTP listen-error handling are implemented
  but were not directly verified; verification processes were stopped by the shell.
- CORS is browser access control, not authentication. A disallowed Origin still
  receives an HTTP response but cannot read it in a compliant browser because the
  configured allow-origin value does not match. curl/Postman do not enforce CORS.
- JSON/form bodies are limited to 16 KB; URL-encoded forms allow 100 parameters.
  Request logs omit query strings, headers, and bodies. Unexpected errors use a
  generic message and status-only log to avoid exposing credentials or input.
- URI validation checks the scheme/basic shape; Mongoose validates remaining URI
  details and performs the actual connection. Initial startup requires MongoDB;
  no HTTP endpoint is available if initial connection fails.
- No later-phase features or deployment resources have been created.
