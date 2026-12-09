# ARCHITECT AI strategy

## Product rule

The core product must not require paid API keys, subscriptions, or paid inference. A user must never be silently switched to a paid model. If no eligible free model is available, queue the task, offer a smaller task, or explain the quota state.

## First hosted provider: Cloudflare Workers AI

ARCHITECT supports Cloudflare Workers AI through its OpenAI-compatible Chat Completions endpoint:

`https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1/chat/completions`

Select it explicitly with `ARCHITECT_AI_PROVIDER_TYPE=cloudflare-workers-ai`. Store all credentials only as server-side environment variables:

- `ARCHITECT_AI_GENERATION_ENABLED=true`
- `ARCHITECT_AI_PROVIDER_TYPE=cloudflare-workers-ai`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `ARCHITECT_AI_MODEL` (defaults to `@cf/zai-org/glm-4.7-flash`)
- `ARCHITECT_AI_ALLOWED_GITHUB_IDS` (comma-separated numeric GitHub user IDs)

The API token must have Cloudflare Workers AI permissions. Never put it in browser code, GitHub commits, project files, or chat.

### Starter model candidates

| Model ID | Suggested use | Free-plan note |
|---|---|---|
| `@cf/zai-org/glm-4.7-flash` | Default coding and general tasks | Listed by Cloudflare as available on Workers Free |
| `@cf/google/gemma-4-26b-a4b-it` | Alternative planning, review and general tasks | Listed by Cloudflare as available on Workers Free |

These are candidates, not guarantees of uptime, capacity or output quality. The free allocation is 10,000 Neurons per day, not a fixed number of messages. Some larger models require paid billing. ARCHITECT must not select paid-only models automatically. Monitor neuron usage and stop when the free allocation is exhausted.

Official references:
- REST API: https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/
- Model catalog: https://developers.cloudflare.com/workers-ai/models/
- Pricing and free allocation: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Model eligibility changes: https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/

### Task-specific model routing

Optional server-side overrides:
- `ARCHITECT_AI_MODEL_PLANNING`
- `ARCHITECT_AI_MODEL_ARCHITECTURE`
- `ARCHITECT_AI_MODEL_UI`
- `ARCHITECT_AI_MODEL_CODING`
- `ARCHITECT_AI_MODEL_DEBUGGING`
- `ARCHITECT_AI_MODEL_REVIEW`
- `ARCHITECT_AI_MODEL_TESTING`
- `ARCHITECT_AI_MODEL_DOCUMENTATION`

An unset override uses `ARCHITECT_AI_MODEL`. This is model selection within one configured provider/account, not simultaneous independent agents. Use only models currently available and eligible for the account's intended free plan.

## Other provider candidates

- Gemma, Qwen and DeepSeek model families can be evaluated when a legitimate hosted endpoint or eligible inference provider is available.
- GitHub Models is not treated as a live inference provider; its former playground/API was retired.
- Hugging Face hosted inference is not assumed free. Open model weights do not imply free hosted API usage.

Before enabling another provider, verify its endpoint, free quota, rate limits, model terms, privacy/data retention and structured-output support.

## Routing policy

1. Classify each task.
2. Use the explicitly configured task-specific model, or the configured default.
3. Never route to a paid endpoint as a fallback.
4. Record provider, model, latency, quota response and token usage without logging secrets.
5. When free allowance or provider capacity is exhausted, pause safely and tell the user.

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

Agents are workflow roles. They do not imply one dedicated model per role or simultaneous model calls.

## Important constraints

Free inference is quota-limited and can be withdrawn or changed by providers. No provider key belongs in browser code or a public repository. Provider credentials must be stored as server-side environment secrets.

## AI inference access gate

AI generation endpoints require a valid signed-in GitHub session, a complete HTTPS provider configuration, `ARCHITECT_AI_GENERATION_ENABLED=true`, and the signed-in account's numeric GitHub user ID in `ARCHITECT_AI_ALLOWED_GITHUB_IDS`.

The allowlist is deny-by-default. It is an access gate, not a distributed rate limiter or usage budget. Before enabling generation for multiple users, deploy a durable shared rate limiter, per-user quotas, usage ceilings and abuse monitoring.

The workspace displays provider and allowlist readiness without exposing credentials or allowlisted IDs. Provider status is configuration status only; it does not prove that credentials work or that a model has free capacity.

## Live connection verification

The workspace includes a user-triggered `POST /api/ai/test` check. It requires a valid GitHub session and allowlisted numeric GitHub user ID, then sends a short fixed prompt (no project files) with a small output-token ceiling. It reports provider/model and usage metadata without exposing credentials. It is never run automatically. A successful test confirms one short request worked at that moment; it does not guarantee future capacity or a free quota.
