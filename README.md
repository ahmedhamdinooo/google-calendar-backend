# Google Calendar Backend

> A full-featured NestJS calendar API with Google OAuth, event management, and PostgreSQL persistence.

**Author**: Ahmed Hamdy  
**Repository**: [ahmedhamdinooo/google-calendar-backend](https://github.com/ahmedhamdinooo/google-calendar-backend)

## Project Overview

- **Name**: google-calendar-backend
- **Purpose**: NestJS backend that manages users and events, integrates with Google OAuth and Google Calendar, and persists data in PostgreSQL via Prisma.

**Authentication**

- **Methods**: Local (email + password) and Google OAuth 2.0.
- **Tokens**: JWT access token (short-lived) and JWT refresh token (long-lived). Refresh tokens are hashed and stored in the DB.
- **Google OAuth**: Uses `passport-google-oauth20` with `accessType: 'offline'` and `prompt: 'consent'` to obtain refresh tokens. Google tokens are stored on the `User` record (`googleAccessToken`, `googleRefreshToken`).

**Key Endpoints**

- `POST /auth/signup` — Create local user (body: `{ email, password }`).
- `POST /auth/signin` — Local signin (usernameField is `email`). Returns `{ accessToken, refreshToken }`.
- `POST /auth/refresh` — Exchange a refresh token for new tokens. The endpoint expects the refresh token in the request body field `refresh` (e.g. `{ "refresh": "<token>" }`).
- `GET /auth/google/login` — Start Google OAuth flow.
- `GET /auth/google/callback` — Google OAuth callback; returns `{ accessToken, refreshToken }` on success.
- `POST /calendar` — Create event (protected by Bearer JWT).
- `GET /calendar` — List events (protected).
- `GET /calendar/:id` — Get event (protected).
- `PUT /calendar/:id` — Update event (protected).
- `DELETE /calendar/:id` — Delete event (protected).
- `POST /calendar/sync` — Sync from Google Calendar (protected). Uses stored `calendarSyncToken` to perform incremental sync.

**External Integrations**

- Google OAuth + Google Calendar via the `googleapis` package. Strategy requests scopes:
  - `email`, `profile`
  - `https://www.googleapis.com/auth/calendar`
  - `https://www.googleapis.com/auth/calendar.events`
- Database: PostgreSQL accessed via Prisma ORM (`@prisma/client`).
- No Redis, WebSockets, or scheduler/cron were detected in the codebase. (There is an `express-session` dependency, but it is not used in the code.)

**Database & ORM**

- Prisma is used with the `schema.prisma` in `prisma/`.
- Datasource: `postgresql`, connection via `DATABASE_URL` env var.
- Models of interest: `User` and `Event`. Important user fields: `password` (hashed with `argon2`), `hashedRefreshToken`, `googleAccessToken`, `googleRefreshToken`, `calendarSyncToken`.

**Project Architecture**

- NestJS modular architecture: `AuthModule`, `UserModule`, `CalendarModule`, `PrismaModule`.
- Auth uses Passport strategies:
  - `LocalStrategy` for email/password sign-in
  - `JwtStrategy` for access token validation (Bearer token)
  - `RefreshStrategy` for validating refresh tokens (expects `refresh` field in body)
  - `GoogleStrategy` for OAuth
- Services handle business logic (`AuthService`, `UserService`, `CalendarService`, `GoogleCalendarService`). Controllers expose HTTP routes.

**Environment Variables**
See `.env.example` for all required variables. The app loads `.env` via `@nestjs/config`.

**Developer Quick Start**

1. Copy and edit environment variables:
   - Copy `.env.example` to `.env` and fill values.

2. Install dependencies:

```
npm install
```

3. Apply Prisma migrations (local development):

```
npx prisma migrate dev
```

4. Run in development mode:

```
npm run start:dev
```

**Notes & Implementation Details**

- Refresh flow: refresh tokens are signed with a separate secret (`REFRESH_JWT_SECRET`) and expiry (`REFRESH_JWT_EXPIRES_IN`). The refresh token is returned on login and stored hashed in the DB (`hashedRefreshToken`). The `RefreshStrategy` extracts the refresh token from the request body field named `refresh`.
- Google Calendar sync: `CalendarService.syncFromGoogle` calls Google API and stores `calendarSyncToken` on the `User` model to enable incremental sync.
- If Google OAuth env vars are not set the Google guard throws `ServiceUnavailableException` and routes are unavailable.

**Where to look in code**

- `src/auth/*` — authentication guards, strategies, and `AuthService`.
- `src/calendar/*` — calendar controller, service and `GoogleCalendarService`.
- `src/prisma/*` — Prisma module and `PrismaService`.
- `prisma/schema.prisma` — DB schema.

## Example Requests

### Local Authentication

**Sign up:**

```bash
curl -X POST http://localhost:3000/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"SecurePassword123"}'
```

**Sign in:**

```bash
curl -X POST http://localhost:3000/auth/signin \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"SecurePassword123"}'
```

Returns:

```json
{
  "id": "uuid",
  "email": "user@example.com",
  "accessToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc..."
}
```

**Refresh token:**

```bash
curl -X POST http://localhost:3000/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refresh":"<your_refresh_token>"}'
```

### Calendar Events

**Create event (using Bearer token):**

```bash
curl -X POST http://localhost:3000/calendar \
  -H "Authorization: Bearer <your_access_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "title":"Meeting",
    "description":"Team sync",
    "startTime":"2026-02-15T10:00:00Z",
    "endTime":"2026-02-15T11:00:00Z",
    "timeZone":"UTC"
  }'
```

**List events (with pagination):**

```bash
curl -X GET "http://localhost:3000/calendar?page=1&limit=10" \
  -H "Authorization: Bearer <your_access_token>"
```

**Get event:**

```bash
curl -X GET http://localhost:3000/calendar/<event_id> \
  -H "Authorization: Bearer <your_access_token>"
```

**Update event:**

```bash
curl -X PUT http://localhost:3000/calendar/<event_id> \
  -H "Authorization: Bearer <your_access_token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Updated Title"}'
```

**Delete event:**

```bash
curl -X DELETE http://localhost:3000/calendar/<event_id> \
  -H "Authorization: Bearer <your_access_token>"
```

**Sync from Google Calendar:**

```bash
curl -X POST http://localhost:3000/calendar/sync \
  -H "Authorization: Bearer <your_access_token>"
```

Returns sync summary: `{ synced: number, added: number, updated: number, deleted: number }`

### Google OAuth

**Initiate OAuth (opens browser):**

```bash
# Redirect to this URL in your client
http://localhost:3000/auth/google/login
```

After user authorizes, Google redirects to `/auth/google/callback` and returns tokens.

