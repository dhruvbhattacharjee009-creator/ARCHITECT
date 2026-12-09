# ARCHITECT

**A free-first AI engineering workspace for students and independent builders.**

ARCHITECT is being built as a real engineering workflow: plan a project, manage its files, connect an explicitly configured model, review generated changes, and test before publishing.

## Current implementation

- Next.js 14, React 18, TypeScript and Tailwind.
- Browser-local project workspace with file creation, editing, saving and download.
- Safe read-only file console (not an operating-system shell).
- Deterministic project planner exposed through a validated API route. It is rule-based, not an LLM.
- Server-side OpenAI-compatible provider adapter and provider status endpoint.
- GitHub OAuth sign-in foundation with signed HTTP-only sessions.
- AI generation API requires a valid signed-in session.
- AI generation is disabled by default until deployment abuse controls and provider configuration are ready.
- GitHub Actions production build is used for continuous integration.

## Important limitations

- GitHub OAuth requires operator-created OAuth App credentials and a registered callback URL.
- Projects currently persist in the browser's local storage; there is no account-backed cloud sync yet.
- No live AI provider is connected by default. Open model weights do not mean hosted inference is free.
- No real shell, isolated code runner, Git push/pull, autonomous multi-agent execution, or end-to-end browser test is claimed yet.
- Free inference providers may impose quotas, data-use conditions and rate limits. ARCHITECT will not silently fall back to a paid model.

## Run locally

```bash
npm install
npm run dev
```

Requires Node.js 20.9 or newer.

## Environment configuration

See [`docs/AUTHENTICATION.md`](docs/AUTHENTICATION.md) and [`.env.example`](.env.example). OAuth credentials, session signing secrets and model API keys must be server-side environment variables. Never commit real secrets or use `NEXT_PUBLIC_*` for private credentials.

Keep `ARCHITECT_AI_GENERATION_ENABLED=false` until authentication, deployment abuse controls and an explicitly approved provider are configured.

## Security principles

- Never commit API keys, OAuth tokens, private keys or user secrets.
- Never execute untrusted repository code on the web server.
- Future workers must be isolated, time-limited, resource-limited and auditable.
- Generated changes must remain unpublished until the user approves them.

## License

MIT

## Isolated build worker (starter)

A copyable, manually triggered GitHub Actions workflow is available at [docs/templates/architect-user-build.yml](docs/templates/architect-user-build.yml). It runs in a user's own repository with read-only permissions, no supplied secrets, bounded timeouts, and short-lived artifacts. See [docs/BUILD-WORKER.md](docs/BUILD-WORKER.md) for setup and limitations. This is not yet integrated with the ARCHITECT dashboard and does not execute browser-local workspace files.

## GitHub App repository discovery

The workspace includes an initial read-only GitHub App integration. See [docs/GITHUB-APP.md](docs/GITHUB-APP.md) for operator setup. It lists repositories granted to a personal-account installation; it does not yet push files, dispatch workflows, or retrieve build artifacts. The App must be configured with server-side secrets before connection can work.

## Deployment

ARCHITECT requires a Next.js-capable host because it uses server-side API routes. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the deployment checklist and safe environment configuration. A live URL is only available after the hosting provider completes deployment; GitHub Actions CI is not itself a public website host.
