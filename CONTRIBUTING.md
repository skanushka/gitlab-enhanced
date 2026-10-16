# Contributing to GitLab Enhanced MCP Server

Thank you for your interest in improving `gitlab-enhanced`! We welcome contributions from the community to make this the premier Model Context Protocol server for GitLab.

---

## Development Setup

### Prerequisites
- Node.js >= 18.0.0
- npm >= 9.0.0
- A GitLab Personal Access Token or Project Access Token with `api` or `read_api` scopes

### Clone and Install
```bash
git clone https://github.com/skanushka/gitlab-enhanced.git
cd gitlab-enhanced
npm install
```

### Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Populate `GITLAB_TOKEN` with your access token.

---

## Available Scripts

| Command | Action |
|---|---|
| `npm run dev` | Run server locally via `ts-node` |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm run lint` | Type-check without emitting (`tsc --noEmit`) |
| `npm test` | Run full unit test suite via Vitest |
| `npm run test:watch` | Run Vitest in interactive watch mode |
| `npm run prepublishOnly` | Pre-publish verification (lint, test, build) |

---

## Coding Standards

1. **Production-Ready Quality:** Maintain high code readability, separation of concerns, and clean abstractions.
2. **Strict Typing:** All tools and client methods must have comprehensive TypeScript interfaces. Avoid unconstrained `any` types where possible.
3. **No stdout Pollution:** `console.log` must **never** be used in runtime paths, as it corrupts the MCP JSON-RPC stdio transport. Use `logger.info`, `logger.warn`, or `logger.error` which route to `stderr`.
4. **Test Requirements:** Every new feature, endpoint, or tool must include unit tests in the `tests/` directory. All tests must pass before opening a Merge Request.

---

## Submitting a Merge Request

1. Create a feature branch:
   ```bash
   git checkout -b feature/my-new-tool
   ```
2. Commit your changes following [Conventional Commits](https://www.conventionalcommits.org/):
   ```bash
   git commit -m "feat(security): add support for container scanning findings"
   ```
3. Run quality checks:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
4. Push your branch and open a Merge Request on GitLab.
