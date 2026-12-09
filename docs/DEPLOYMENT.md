# Deploying ARCHITECT

ARCHITECT is a Next.js application with server-side API routes, signed sessions, and server-only provider configuration. It must run on a Next.js-capable host; GitHub Pages static hosting is not compatible with the current application.

## Deployment target

Use a managed Next.js host such as Vercel. The free tier and its limits can change; check the host's current terms before deploying. An eligible account holder/deployment owner should create and manage the hosting account where required by the provider's age and account terms.

1. Sign in to the hosting provider.
2. Import `dhruvbhattacharjee009-creator/ARCHITECT` from GitHub.
3. Select the repository's `main` branch.
4. Confirm the framework is detected as **Next.js**.
5. Use the repository root as the project root. The build command is `npm run build`; the install command is `npm install`.
6. Deploy with AI generation disabled. Do not add model keys until the provider, access controls, rate limits, quotas, and abuse monitoring have been reviewed.

The host will generate the real deployment URL after a successful deployment. Do not guess or publish a URL before the host reports it.

## Required environment variables

For a first UI-only deployment, no GitHub OAuth or AI provider secrets are required. The home page and local workspace can be inspected without enabling AI generation.

To enable GitHub sign-in later, configure these as server-side environment variables in the hosting dashboard:

- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`
- `ARCHITECT_GITHUB_REDIRECT_URI` — exact HTTPS URL ending in `/api/auth/callback`
- `ARCHITECT_SESSION_SECRET` — at least 32 characters

The GitHub OAuth application's callback URL must exactly match `ARCHITECT_GITHUB_REDIRECT_URI`.

For the GitHub App repository-discovery feature, configure its App ID, client ID/secret, private key, and webhook/installation settings exactly as documented in [GITHUB-APP.md](GITHUB-APP.md). Do not put secrets in source files, commit history, browser-visible variables, or chat messages.

Keep these disabled/empty until a separate security review is complete:

- `ARCHITECT_AI_GENERATION_ENABLED=false`
- `ARCHITECT_AI_ALLOWED_GITHUB_IDS=` (empty means deny all)

A configured provider key does not prove the model is free, available, or within quota. Never enable public generation without durable shared rate limiting, per-user quotas, cost ceilings, and abuse monitoring.

## What a UI deployment does and does not provide

A successful deployment makes the current Next.js interface accessible by URL. It does not automatically provide account-backed project sync, live model inference, a remote shell, isolated code execution, repository write access, or an end-to-end build worker. Projects currently remain in browser local storage.

## Deployment verification checklist

- [ ] Host reports deployment status as Ready.
- [ ] Open the generated HTTPS URL on desktop and Android.
- [ ] Home page loads without browser-console errors.
- [ ] Create a sample project and open the workspace.
- [ ] Edit a file, save it, refresh, and confirm browser-local persistence.
- [ ] Export a build ZIP and verify it downloads.
- [ ] Confirm AI generation remains disabled until security prerequisites are met.
- [ ] Configure OAuth/App secrets only in the hosting provider's server-side environment settings.
