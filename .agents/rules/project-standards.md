---
trigger: always_on
---

# RailSheba — Permanent Engineering Standards

These rules are mandatory for all development work in the `railway-tickets` workspace.

## 1. Blueprint First
- Before writing or modifying any application code, always read:
  - `docs/RULES.md`
  - `docs/SCHEMA_AND_API.md`
  - `docs/ROADMAP.md`
- Ensure every collection name, field name, status enum (`SHOVON_CHAIR`, `SNIGDHA`, `AC_B`, `LOCKED`, `CONFIRMED`, `CANCELLED`, `ACTIVE`, `DELAYED`, `PASSENGER`, `OPERATOR`, `ADMIN`), API path, JSON payload, and domain formula (including `existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder`) matches these blueprint documents exactly.

## 2. Tech Stack & Type Safety
- **Strict TypeScript:** Zero `any` anywhere in `/server` or `/client`. Enable `"strict": true` in `tsconfig.json` and define explicit types, interfaces, or Zod-inferred types (`z.infer<typeof ...>`) for all inputs, outputs, and database models.
- **Backend (`/server`):** Use Express, TypeScript, Mongoose, Zod, and Better Auth.
- **Frontend (`/client`):** Use Next.js App Router, TypeScript, Tailwind CSS, pre-installed `shadcn/ui` components (`@/components/ui/*`), and **`lucide-react` icons** (never write manual inline `<svg>` icons when `lucide-react` provides them).
- **Toast Notifications (`shadcn/ui`):** Always use the pre-installed `shadcn/ui` `toast` manager (`import { toast } from "@/components/ui/toast"`, with `<Toaster>` mounted in `client/app/layout.tsx`) for all success, error, warning, and info feedback—never rely on `console.log`/`alert` for user-facing notifications.
- **Code Readability & Bengali Comments:** Keep code clean, well-structured, and readable, and include concise Bengali comments explaining what each section/function does and why so the developer can immediately understand every change.

## 3. Security & Concurrency
- **Zero Client Trust:** Never trust ticket prices, fares, discounts, or user roles sent from the frontend. Always compute fares server-side from `Trains.routeStops` (`distanceFromOrigin`) and `Trains.fareConfig` (`ClassType`), and enforce `PASSENGER` / `OPERATOR` / `ADMIN` authorization on the server via Better Auth session middleware.
- **Atomic Seat Locking:** Always use MongoDB multi-document transactions (`session.withTransaction(...)`) or atomic `findOneAndUpdate` operations when locking, confirming, or cancelling seats to guarantee zero double-booking under concurrency.
- **TTL & Expiration Enforcement:** Always pair the MongoDB TTL index on `lockExpiresAt` (`expireAfterSeconds: 0`, `partialFilterExpression: { status: "LOCKED" }`) with explicit query-time expiration checks (`lockExpiresAt > new Date()`).

## 4. Step-by-Step Execution
- Only implement **one checklist task at a time** from `docs/ROADMAP.md` when asked by the user.
- After completing and verifying a task, mark that exact checklist item as `[x]` in `docs/ROADMAP.md`.
