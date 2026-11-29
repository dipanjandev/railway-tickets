---
description: Implement the next unchecked task from planning/ROADMAP.md, verify TypeScript types, and mark it complete.
---

# Next Task Workflow

1. Read `planning/ROADMAP.md`, `domain/RULES.md`, `database/SCHEMA_AND_API.md`, and `.agent/rules/project-standards.md`.
2. Locate the next unchecked `[ ]` checklist item in `planning/ROADMAP.md` (following Milestone/Dependency order).
3. Carefully read the referenced sections in `domain/RULES.md` and `database/SCHEMA_AND_API.md` so all collection names, field names, enums, API paths, and domain formulas match the blueprint exactly.
4. Implement **only that single task** using strict TypeScript (zero `any`) and following all security/concurrency rules.
5. Run `tsc --noEmit` in the affected workspace (`/server` and/or `/client`, using `npx.cmd tsc --noEmit` or `npm.cmd run typecheck` on Windows PowerShell) to verify zero TypeScript errors, plus any relevant tests for that task.
6. Update `planning/ROADMAP.md` to mark that exact checklist item as `[x]`.
7. Summarize what was implemented, the exact files changed, and the verification output.
