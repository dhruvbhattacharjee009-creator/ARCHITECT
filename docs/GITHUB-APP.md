# GitHub App integration

## Purpose

ARCHITECT uses a GitHub App installation for repository access instead of expanding the existing sign-in OAuth scope. The first milestone is deliberately read-only repository discovery. The app's installation token is created server-side and is never returned to the browser.

## Create the GitHub App

Create a GitHub App owned by the deployment operator. Configure:

- Homepage URL: the deployed ARCHITECT origin.
- Callback URL: `https://YOUR_DOMAIN/api/github/install/callback`.
- Setup URL: `https://YOUR_DOMAIN/api/github/install/callback`.
- Webhook: disabled for this initial milestone.
- Repository permissions: **Metadata: Read-only** and **Contents: Read and write**.
- Subscribe to no events for this milestone.
- Where possible, restrict installation to selected repositories rather than all repositories.
- This first implementation links only installations on the same personal GitHub account as the signed-in user; organization installations are intentionally rejected.

Do not grant Contents write, Actions write, Administration, Workflows, or other permissions at this stage.

## Server environment

Set these server-side deployment secrets:

- `GITHUB_APP_ID`: numeric GitHub App ID.
- `GITHUB_APP_SLUG`: GitHub App URL slug (the part after `github.com/apps/`).
- `GITHUB_APP_PRIVATE_KEY`: PEM private key; preserve newlines or use escaped `\\n`.
- Keep `ARCHITECT_SESSION_SECRET` configured with at least 32 characters.

Do not use `NEXT_PUBLIC_*` variables for these values. Never commit the private key or paste it into chat.

The existing GitHub OAuth app remains responsible only for sign-in with `read:user`. Do not broaden its scope to `repo`.

## Flow

1. The signed-in user chooses **Connect GitHub App**.
2. ARCHITECT creates a short-lived random state cookie and redirects to the GitHub App installation page.
3. GitHub redirects to the callback with installation ID and state.
4. ARCHITECT verifies state and signs an HttpOnly installation cookie bound to the current signed-in user.
5. The repositories endpoint creates a short-lived installation access token on the server and requests the repositories granted to that installation.
6. Only repository metadata is returned to the browser.

## Current limits

- Read-only repository discovery only.
- No clone, upload, commit, push, branch creation, workflow dispatch, log retrieval, or artifact retrieval yet.
- The installation cookie lasts seven days and is tied to the signed-in account. Reinstall or disconnect controls are not implemented yet.
- GitHub App credentials must be configured by the deployment operator before the feature can connect.
- This feature has not completed a real GitHub App installation round trip until an operator configures the app and tests it on the deployed HTTPS domain.
