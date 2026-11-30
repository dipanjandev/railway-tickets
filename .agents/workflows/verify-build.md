---
description: Run production builds in both /server and /client and report any type, lint, or build errors.
---

# Verify Build Workflow

1. Run `npm run build` inside `/server` (on Windows PowerShell, use `npm.cmd run build` inside `server/`).
2. Run `npm run build` inside `/client` (on Windows PowerShell, use `npm.cmd run build` inside `client/`).
3. Also run `tsc --noEmit` (`npm.cmd run typecheck`) in `/server` and `/client` if not already covered by the build step.
4. Report the exact command results and clearly list any TypeScript, lint, or build errors found (with file paths and line numbers), or confirm both builds passed cleanly.
