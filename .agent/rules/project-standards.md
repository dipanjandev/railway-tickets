---
trigger: always_on
---

# RailSheba — Permanent Engineering Standards

These rules are mandatory for all development work in the `railway-tickets` workspace.

## 1. Blueprint First
- Before writing or modifying any application code, always read:
  - `domain/RULES.md`
  - `database/SCHEMA_AND_API.md`
  - `planning/ROADMAP.md`
- Ensure every collection name, field name, status enum (`SHOVON_CHAIR`, `SNIGDHA`, `AC_B`, `LOCKED`, `CONFIRMED`, `CANCELLED`, `ACTIVE`, `DELAYED`, `PASSENGER`, `ADMIN`), API path, JSON payload, and domain formula (including `existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder`) matches these blueprint documents exactly.

## 2. Tech Stack & Type Safety
- **Strict TypeScript:** Zero `any` anywhere in `/server` or `/client`. Enable `"strict": true` in `tsconfig.json` and define explicit types, interfaces, or Zod-inferred types (`z.infer<typeof ...>`) for all inputs, outputs, and database models.
- **Backend (`/server`):** Use Express, TypeScript, Mongoose, Zod, and Better Auth.
- **Frontend (`/client`):** Use Next.js App Router, TypeScript, Tailwind CSS, and **inline SVG icons only** — never install external icon packages (such as `lucide-react`, `react-icons`, `heroicons`, etc.).

## 3. Security & Concurrency
- **Zero Client Trust:** Never trust ticket prices, fares, discounts, or user roles sent from the frontend. Always compute fares server-side from `Trains.routeStops` (`distanceFromOrigin`) and `Trains.fareConfig` (`ClassType`), and enforce `PASSENGER` / `ADMIN` authorization on the server via Better Auth session middleware.
- **Atomic Seat Locking:** Always use MongoDB multi-document transactions (`session.withTransaction(...)`) or atomic `findOneAndUpdate` operations when locking, confirming, or cancelling seats to guarantee zero double-booking under concurrency.
- **TTL & Expiration Enforcement:** Always pair the MongoDB TTL index on `lockExpiresAt` (`expireAfterSeconds: 0`, `partialFilterExpression: { status: "LOCKED" }`) with explicit query-time expiration checks (`lockExpiresAt > new Date()`).

## 4. Step-by-Step Execution
- Only implement **one checklist task at a time** from `planning/ROADMAP.md` when asked by the user.
- After completing and verifying a task, mark that exact checklist item as `[x]` in `planning/ROADMAP.md`.
