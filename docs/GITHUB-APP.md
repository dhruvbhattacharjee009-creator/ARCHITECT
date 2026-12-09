# GitHub App integration

## Purpose

ARCHITECT uses a GitHub App installation for repository access instead of expanding the existing sign-in OAuth scope. The installation token is created server-side and is never returned to the browser. The user can inspect accessible repositories, publish approved workspace files to a separate branch, and request a pull request for human review.

## Create the GitHub App

Create a GitHub App owned by the deployment operator. Configure:

- Homepage URL: the deployed ARCHITECT origin.
- Callback URL: `https://YOUR_DOMAIN/api/github/install/callback`.
- Setup URL: `https://YOUR_DOMAIN/api/github/install/callback`.
- Webhook: disabled for this initial milestone.
- Repository permissions:
  - **Metadata: Read-only**
  - **Contents: Read and write**
  - **Pull requests: Read and write** (needed for automatic PR creation; branch publishing still works if PR creation is denied).
  - **Actions: Read and write** (needed to dispatch and read the user-owned build workflow from the ARCHITECT dashboard).
- Subscribe to no events for this milestone.
- Where possible, restrict installation to selected repositories rather than all repositories.
- This implementation links only installations on the same personal GitHub account as the signed-in user; organization installations are intentionally rejected.

Do not grant Administration, Workflows, or other unrelated permissions. The Actions permission is used only to start and inspect the fixed, manually triggered build workflow; ARCHITECT does not edit workflow files through the GitHub App.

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
7. After the user explicitly confirms publishing, ARCHITECT validates every path and size, checks for existing path collisions, creates blobs and a commit, and creates a new branch.
8. ARCHITECT then attempts to open a pull request from that branch into the repository default branch. If PR permission is missing, the branch is still published safely and the UI provides the commit link and explains the missing permission.

## Safety properties

- Existing repository paths are never overwritten; collisions stop publishing.
- Truncated remote trees stop publishing because collision checks cannot be trusted.
- Publishing is size-limited and path-validated.
- The default branch is never updated by this operation.
- The browser never receives an installation token or private key.
- A pull request is a review request, not an automatic merge. A human must inspect and merge it.

## Current limits

- No automatic artifact download/import into the workspace yet.
- The installation cookie lasts seven days and is tied to the signed-in account. Reinstall or disconnect controls are not implemented yet.
- GitHub App credentials must be configured by the deployment operator before the feature can connect.
- The feature has not completed a real GitHub App installation and publish round trip until an operator configures the app and tests it on the deployed HTTPS domain.


## Loading a repository into the workspace

The workspace can load the selected repository's default branch through `POST /api/github/import`. The server checks the signed-in user and installation cookie, confirms that the repository is granted to the installation, and reads the Git tree and blobs using a short-lived installation token.

The import is all-or-nothing and rejects truncated trees, unsafe paths, more than 300 files, files over 1 MB, total content over 5 MB, binary files and invalid UTF-8. The browser asks before replacing the current local workspace.

This is a controlled import/export handoff, not automatic bidirectional sync. Browser-local edits are not uploaded until the user explicitly publishes them. For a cross-device handoff, publish a branch, review and merge its pull request, then load the repository from the other device.


## Dashboard-triggered build worker

The GitHub repositories panel can now dispatch the fixed workflow
`.github/workflows/architect-build.yml` on the repository's default branch and
poll its status. The workflow must first be committed to that branch; the
**Export Build ZIP** action includes it. The dashboard sends no model keys,
deployment secrets, or other repository secrets to the runner.

The dispatch endpoint uses the selected repository ID and re-checks that it is
granted to the signed-in user's installation. The status endpoint performs the
same authorization check before returning the latest matching manual workflow
run. Completed runs can return job/step summaries, short-lived artifact metadata, and size-limited, redacted text logs when GitHub exposes them. Users can explicitly send diagnostics to the AI proposal pipeline; proposed changes remain subject to per-file approval. Artifacts can be downloaded from the GitHub Actions run page.
