# ARCHITECT GitHub authentication

ARCHITECT uses GitHub OAuth to establish a signed, HTTP-only browser session.

## Required server environment variables

- `GITHUB_CLIENT_ID`: OAuth App client ID.
- `GITHUB_CLIENT_SECRET`: OAuth App client secret.
- `ARCHITECT_GITHUB_REDIRECT_URI`: exact callback URL registered with GitHub, ending in `/api/auth/callback`.
- `ARCHITECT_SESSION_SECRET`: random secret with at least 32 characters.
- `ARCHITECT_AI_GENERATION_ENABLED`: keep `false` until the public deployment has abuse controls and an approved provider.
- `ARCHITECT_AI_BASE_URL`, `ARCHITECT_AI_API_KEY`, `ARCHITECT_AI_MODEL`: optional server-side model configuration.

Create a GitHub OAuth App in GitHub Developer Settings. Set its callback URL to the exact value used for `ARCHITECT_GITHUB_REDIRECT_URI`. Do not commit OAuth secrets or paste them into client-side variables.

## Routes

- `GET /api/auth/github`: starts OAuth with a one-time state value.
- `GET /api/auth/callback`: verifies state, exchanges the code server-side, retrieves the GitHub profile, and creates a signed session.
- `GET /api/auth/session`: returns the current signed-in user.
- `POST /api/auth/logout`: clears the session cookie.

The session cookie is HTTP-only, SameSite=Lax, signed with HMAC-SHA256, and expires after seven days. The GitHub access token is not stored in the browser or persisted by ARCHITECT.

## Important deployment note

OAuth is not active until the operator configures all required environment variables and registers the matching callback URL. The app must be served over HTTPS in production. AI generation remains disabled by default.
