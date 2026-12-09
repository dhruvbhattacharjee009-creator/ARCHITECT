# ARCHITECT isolated build worker

## Why this design

ARCHITECT's Next.js application must never execute user-supplied project code in its own server process. The starter worker therefore runs only inside a repository controlled by the project owner, on a short-lived GitHub-hosted runner.

## Current milestone

The repository includes a copyable workflow at `docs/templates/architect-user-build.yml`. It is deliberately:

- Manually triggered with `workflow_dispatch`; it does not run on pushes or pull requests.
- Read-only for repository contents.
- Configured with checkout credential persistence disabled.
- Not passed provider keys, deployment secrets, or other user secrets.
- Limited to 15 minutes, with bounded install/test/build steps.
- Intended for Node.js repositories that have `package.json`, a `build` script, and optionally a `test` script.
- Configured to upload common build directories as a short-retention artifact.

## How to use it

1. Copy `docs/templates/architect-user-build.yml` from ARCHITECT into the target project's `.github/workflows/architect-build.yml`.
2. Commit the workflow to that project repository.
3. Open the target repository's **Actions** tab.
4. Select **ARCHITECT User-Owned Build Worker**, choose the branch, and run it manually.
5. Inspect the test/build logs and download the artifact if one was produced.

The workflow is a starter template. It is not yet launched or controlled from the ARCHITECT web UI, and it does not automatically receive files from the browser-local workspace. The user must first place the approved project files in their own repository.

## Security and reliability boundaries

- GitHub-hosted runners are ephemeral CI machines, not a hardened multi-tenant execution service operated by ARCHITECT.
- This workflow does not provide a general shell API to the ARCHITECT web app.
- It intentionally does not receive secrets. Projects that require private package registries, signing keys, deployment credentials, or external services will not build until their owner configures those separately and understands the risk.
- `npm ci --ignore-scripts` reduces install-time script execution. Some packages require install scripts and may fail under this safer default.
- The workflow is Node.js-only. Android Gradle, Python, Rust, iOS, desktop, and arbitrary custom build systems are not supported by this starter template.
- Build output folders vary by framework; inspect the artifact warning/logs if your project uses a different output path.
- GitHub Actions quotas, availability, repository policy, and retention limits apply. ARCHITECT cannot promise unlimited free runner time.
- Do not add untrusted secrets to a workflow that executes generated or third-party code.

## What is not implemented yet

- No GitHub App installation or repository authorization flow in ARCHITECT.
- No import/export bridge from ARCHITECT's local workspace to a remote repository.
- No run creation/status/log polling from the ARCHITECT dashboard.
- No artifact download/import back into the workspace.
- No automatic repair loop based on worker logs.
- No universal sandbox or support for arbitrary project types.

These are separate milestones. Do not describe the product as having cloud builds until the dashboard-to-worker round trip is implemented and tested.
