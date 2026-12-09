# ARCHITECT

**An AI engineering workspace for the next generation of builders.**

ARCHITECT turns a product idea into a structured, testable software project through coordinated AI agents, a transparent engineering workflow, and a learning-first interface.

## Product principles

- **Free-first:** no paid API key or subscription is required to use the core product. Provider quotas and free-tier limits will be made visible; unlimited free inference is not promised.
- **Cloud execution:** builds and agent tasks run on remote infrastructure, not on a user's phone.
- **Human approval:** agents can plan, implement, test, and prepare changes; publishing always requires explicit approval.
- **Learning built in:** explain decisions, generated code, tests, and debugging steps.
- **Real engineering:** clear task states, diffs, logs, test results, and security boundaries—not a pretend chat demo.

## Initial architecture

- Web: Next.js App Router, TypeScript, Tailwind CSS.
- Workspace UI: project navigation, agent activity, editor/preview surfaces, task timeline, and run logs.
- Integration layer (planned): GitHub App/OAuth with least-privilege permissions.
- Orchestration (planned): task graph with bounded agent roles and explicit handoffs.
- Execution (planned): isolated, quota-limited cloud workers; GitHub Actions where appropriate.
- Model routing (planned): pluggable adapters for genuinely available free inference endpoints, with rate limits and graceful fallback.

## Development status

The first milestone is the product shell and design system. Backend execution, model routing, GitHub authorization, and autonomous code changes will be added only after their security and quota behavior is verified.

## Run locally

```bash
npm install
npm run dev
```

Requires Node.js 20.9 or newer.

## Safety and trust

Never commit API keys, OAuth tokens, private keys, or user secrets. Do not execute untrusted repository code on the web server. Every worker must be isolated, time-limited, resource-limited, and auditable. Generated changes remain unpublished until the user approves them.

## License

MIT
