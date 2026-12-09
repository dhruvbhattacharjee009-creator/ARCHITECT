# ARCHITECT AI strategy

## Product rule

The core product must not require paid API keys, subscriptions, or paid inference. A user must never be silently switched to a paid model. If no eligible free model is available, queue the task, offer a smaller task, or explain the quota state.

## Candidate model families

- Google Gemma: planning support, UI reasoning, review, documentation.
- Qwen Coder: code generation, debugging, test generation.
- DeepSeek: architecture reasoning, code tasks, review.
- Gemini API free tier: general orchestration tasks where the specific model is eligible for free access.

These are candidate families, not active integrations. Before enabling a provider, verify:
1. Current model ID and endpoint.
2. Whether API inference is actually free in the target region/account.
3. RPM, daily/monthly quota, context and output limits.
4. Commercial-use and redistribution terms for the model and host.
5. Data retention, training-use and privacy terms.
6. Tool-calling / structured-output behavior required by the agent.

## Routing policy

1. Classify each task.
2. Filter to verified, enabled, free candidates.
3. Rank by task capability, availability, latency and remaining quota.
4. Retry only transient failures, with bounded backoff.
5. Never route to a paid endpoint as a fallback.
6. Record provider, model, latency, quota response and token usage without logging secrets.
7. When all free providers are unavailable, pause safely and tell the user.

## Role mapping

| Role | Preferred capability |
|---|---|
| Product architect | Long-context planning and requirement extraction |
| System designer | Structured reasoning and architecture |
| UI engineer | Component generation and design-system consistency |
| Code engineer | Repository-aware coding |
| Debug engineer | Error diagnosis and minimal repair |
| Quality engineer | Test planning and test generation |
| Reviewer | Security, correctness and maintainability |
| Learning guide | Clear explanations and guided walkthroughs |

Agents are workflow roles. They do not imply one dedicated model per agent or simultaneous model calls.

## Important constraints

Free inference is quota-limited and can be withdrawn or changed by providers. Open model weights do not mean hosted inference is free. No provider key belongs in browser code or a public repository. Provider credentials, if used by the project owner, must be stored as server-side environment secrets.


## AI inference access gate

AI generation endpoints require all of the following:
- A valid signed-in GitHub session.
- A complete HTTPS OpenAI-compatible provider configuration.
- `ARCHITECT_AI_GENERATION_ENABLED=true`.
- The signed-in account's numeric GitHub user ID present in `ARCHITECT_AI_ALLOWED_GITHUB_IDS` (comma-separated).

The allowlist is deny-by-default and prevents an accidentally public deployment from exposing an inference endpoint to every signed-in visitor. It is an access gate, not a distributed rate limiter or usage budget. Before enabling generation for multiple users, deploy a durable shared rate limiter, per-user quotas, cost/usage ceilings and abuse monitoring. Do not treat a process-local counter as a cloud-wide quota.

The workspace displays provider and allowlist readiness without exposing credentials or allowlisted IDs. Provider status is configuration status only; it does not prove that the provider key works or that a selected model currently has free capacity.


## Live connection verification

The workspace includes a user-triggered `POST /api/ai/test` check. It requires a valid GitHub session and an explicitly allowlisted numeric GitHub user ID, then sends a short fixed prompt (no project files) with a small output-token ceiling to the configured model. It reports the provider/model response and usage metadata without exposing the credential. This request consumes provider quota, so it is never run automatically. A successful test confirms that one short request worked at that moment; it does not guarantee future capacity or a free quota.

For an OpenRouter setup, use its OpenAI-compatible API base URL and an exact model ID that currently has the `:free` suffix. Free endpoints can be rate-limited or unavailable. Do not configure a paid model as a fallback. Other providers must be checked against their current account-specific free-tier rules before the deployment owner enables them.
