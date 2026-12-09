# ARCHITECT

**A free-first AI engineering workspace for students and independent builders.**

ARCHITECT is a real engineering workspace in active development: plan a project, manage its files, connect an explicitly configured model, review generated changes, and publish approved work for human review.

## Current implementation

- Next.js 14, React 18, TypeScript and Tailwind.
- Browser-local project workspace with file creation, editing, saving and download.
- Safe read-only file console (not an operating-system shell).
- Deterministic project planner exposed through a validated API route. It is rule-based, not an LLM.
- Server-side OpenAI-compatible provider adapter and provider status endpoint.
- GitHub OAuth sign-in foundation with signed HTTP-only sessions.
- Staged AI build pipeline with reviewable change sets; one configured model is used sequentially, not independent autonomous agents.
- GitHub App repository discovery and safe publishing to a new branch.
- Publishing checks repository path collisions and leaves the default branch untouched.
- Automatic pull-request creation after publishing, when the GitHub App has Pull requests write permission.
- ZIP export and a manually triggered GitHub Actions build-worker template.

## Important limitations

- GitHub OAuth and GitHub App features require operator-created credentials and server-side environment configuration.
- Projects currently persist in browser local storage; account-backed cloud sync is not implemented.
- No live AI provider is connected by default. Open model weights do not mean hosted inference is free.
- AI generation remains disabled until authentication, provider configuration, allowlisting and deployment abuse controls are ready.
- No real shell, general-purpose isolated code runner, autonomous multi-agent execution, or complete end-to-end browser test is claimed.
- The GitHub App installation and publish flow still requires real operator configuration and end-to-end testing on the deployed HTTPS site.
- Free inference providers may impose quotas, data-use conditions and rate limits. ARCHITECT will not silently fall back to a paid model.

## Run locally

```bash
npm install
npm run dev
```

Requires Node.js 20.9 or newer.

## Environment configuration

See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md), [docs/GITHUB-APP.md](docs/GITHUB-APP.md), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [.env.example](.env.example). OAuth credentials, session signing secrets, GitHub App private keys and model API keys must be server-side environment variables. Never commit real secrets or use `NEXT_PUBLIC_*` for private credentials.

Keep `ARCHITECT_AI_GENERATION_ENABLED=false` until authentication, deployment abuse controls and an explicitly approved provider are configured.

## Security principles

- Never commit API keys, OAuth tokens, private keys or user secrets.
- Never execute untrusted repository code on the web server.
- Future workers must be isolated, time-limited, resource-limited and auditable.
- Generated changes must remain unpublished until the user approves them.
- Publishing creates a separate branch; the default branch is never updated by ARCHITECT.

## Isolated build worker (starter)

A copyable, manually triggered GitHub Actions workflow is available at [docs/templates/architect-user-build.yml](docs/templates/architect-user-build.yml). It runs in a user's own repository with read-only permissions, no supplied secrets, bounded timeouts, and short-lived artifacts. See [docs/BUILD-WORKER.md](docs/BUILD-WORKER.md) for setup and limitations. This is not yet integrated with the ARCHITECT dashboard and does not execute browser-local workspace files.

## GitHub App integration

The workspace can list repositories granted to a personal-account installation, publish approved workspace files to a new branch, and open a pull request for review. See [docs/GITHUB-APP.md](docs/GITHUB-APP.md) for operator setup. The App must be configured with server-side secrets and **Metadata: Read-only**, **Contents: Read and write**, and **Pull requests: Read and write** permissions. Organization installations are intentionally not supported by this initial flow.

## Deployment

ARCHITECT requires a Next.js-capable host because it uses server-side API routes. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the deployment checklist and safe environment configuration.


## GitHub-backed project handoff (initial)

The workspace can now load a repository's default branch into the browser editor using the GitHub App. This enables a user to move a project between devices by publishing a reviewed branch, merging it on GitHub, then loading the repository on the other device.

- Import is explicit and asks for confirmation before replacing the current browser workspace.
- Import is limited to 300 text files, 1 MB per file and 5 MB total.
- Unsafe paths, secret-like filenames, oversized repositories, truncated Git trees, binary files and non-UTF-8 files are rejected.
- The installation token stays server-side.
- Browser edits are still stored locally; this is not automatic cloud sync or background autosave.
- To hand off a project: publish to a new branch, review and merge the PR on GitHub, then load the repository on the other device.
