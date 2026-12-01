# RailSheba — Step-by-Step Application Design & Build Prompts

> **Purpose:** এই ফাইলটি RailSheba (Railway Express Tickets) অ্যাপ্লিকেশনটি ধাপে ধাপে ডিজাইন ও ডেভেলপ করার জন্য ready-to-use **Step Prompts** সংগ্রহ।  
> **Usage Rule:** প্রতিবার **একটি Prompt** কপি করে চালান। প্রতিটি ধাপ শেষ হলে `tsc --noEmit` / টেস্ট পাস করেছে কি না নিশ্চিত হয়ে `@docs/ROADMAP.md`-এ `[x]` মার্ক করুন।  
> **Prerequisites Already Done:** `docs/RULES.md`, `docs/SCHEMA_AND_API.md`, `docs/ROADMAP.md`, `.agents/rules/project-standards.md`, `/server` ও `/client` initial setup।

---

## Quick Tips (ব্যবহারের নিয়ম)
- প্রতিটি টাস্ক ধাপে ধাপে চালাতে চাইলে আপনি সরাসরি `/next-task` ওয়ার্কফ্লো ব্যবহার করতে পারেন, অথবা নিচের নির্দিষ্ট **Prompt** কপি করে ব্যবহার করতে পারেন।
- `/server` ও `/client` উভয় অংশের বিল্ড একসাথে চেক করতে `/verify-build` ওয়ার্কফ্লো ব্যবহার করুন।
- **Strict Rules Reminder:** Zero `any` in TypeScript, inline SVG icons only in `/client` (no external icon packages), server-side fare calculation only, and atomic MongoDB transactions for seat locking.

---

## Phase 1: Backend Foundation, Models & Seed Data (Milestone 1)

### Step 1.1 — Error Handling & Zod Validation Middleware
```text
Read @docs/RULES.md, @docs/SCHEMA_AND_API.md, and @.agents/rules/project-standards.md.
Implement only the error utilities and validation middleware in /server/src:
1. Create /server/src/utils/api-error.ts with typed AppError subclasses (BadRequestError 400, UnauthorizedError 401, ForbiddenError 403, NotFoundError 404, ConflictError 409) using strict TypeScript (zero any).
2. Create /server/src/middleware/validate.middleware.ts for Zod validation of req.body, req.query, and req.params.
3. Create /server/src/middleware/error.middleware.ts returning { success: false, error: { code, message, details } } and wire it into /server/src/app.ts.
Run `npm.cmd run typecheck` and `npm.cmd run build` inside /server, then mark the matching tasks [x] in @docs/ROADMAP.md.
```

### Step 1.2 — `Users` & `Stations` Mongoose Models
```text
Read @docs/SCHEMA_AND_API.md (Sections 1.1 & 1.2) and @.agents/rules/project-standards.md.
Create the Users and Stations Mongoose models with strict TypeScript interfaces (zero any):
1. /server/src/models/user.model.ts: fields name, email, emailVerified, image, phone, nid, role ("PASSENGER" | "ADMIN", default "PASSENGER"), timestamps; unique index on email and sparse unique index on phone.
2. /server/src/models/station.model.ts: fields name, code (uppercase), city, distanceFromOrigin, isActive (default true), timestamps; unique index on code and compound index { name: 1, isActive: 1 }.
Run `npm.cmd run typecheck` in /server and mark both model tasks [x] in @docs/ROADMAP.md.
```

### Step 1.3 — `Trains`, `Schedules`, `Bookings` (TTL Index) & `Payments` (SSLCommerz) Mongoose Models
```text
Read @docs/RULES.md and @docs/SCHEMA_AND_API.md (Sections 1.3, 1.4, 1.5, 1.6).
Create the remaining Mongoose models inside `/server/src/modules/` using strict TypeScript (zero any):
1. /server/src/modules/train/train.model.ts: trainNumber (unique), name, routeStops (stationId, stopOrder, arrivalTimeOffsetMins, departureTimeOffsetMins, distanceFromOrigin), coaches (coachName, classType: "SHOVON_CHAIR" | "SNIGDHA" | "AC_B", totalSeats, seats), fareConfig, isActive.
2. /server/src/modules/admin/schedule.model.ts: trainId, journeyDate ("YYYY-MM-DD"), departureAt, status ("ACTIVE" | "DELAYED" | "CANCELLED"), unique compound index { trainId: 1, journeyDate: 1 } and index { journeyDate: 1, status: 1 }.
3. /server/src/modules/booking/booking.model.ts: all fields from SCHEMA_AND_API.md Section 1.5, plus:
   - MongoDB TTL index on lockExpiresAt: { expireAfterSeconds: 0, partialFilterExpression: { status: "LOCKED" } }
   - Segment overlap index: { scheduleId: 1, status: 1, seatNumbers: 1, fromOrder: 1, toOrder: 1 }
   - User limit index: { scheduleId: 1, userId: 1, status: 1 }
   - PNR unique partial index: { pnr: 1 } with partialFilterExpression { pnr: { $exists: true, $type: "string" } }
4. /server/src/modules/payment/payment.model.ts: bookingId, userId, provider ("SSLCOMMERZ"), providerTransactionId (unique), providerValidationId (sparse unique), sessionKey, status ("INITIATED" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED"), amount, currency ("BDT"), bankTransactionId, cardType, paidAt.
Run `npm.cmd run typecheck` and `npm.cmd run build` in /server, then mark these tasks [x] in @docs/ROADMAP.md.
```

### Step 1.4 — Database Seed Script (`Dhaka -> Bhairab -> Sylhet`)
```text
Read @docs/RULES.md (Section 2.1) and @docs/SCHEMA_AND_API.md.
Create /server/src/scripts/seed.ts (idempotent seed script) that populates:
- Stations: Dhaka (DAC), Bhairab (BHB), Sylhet (SYL)
- Train: "Parabat Express" (trainNumber: "709") with routeStops Dhaka (stopOrder 1, 0 km) -> Bhairab (stopOrder 2, 85 km) -> Sylhet (stopOrder 3, 318 km), realistic coaches for SHOVON_CHAIR, SNIGDHA, and AC_B, and fareConfig.
- Daily Schedules for today and tomorrow (status: "ACTIVE").
- Test ADMIN and PASSENGER users.
Add a `"seed": "tsx src/scripts/seed.ts"` script to /server/package.json, run `npm.cmd run typecheck`, and mark the seed task [x] in @docs/ROADMAP.md.
```

---

## Phase 2: Domain Helpers, Search & Atomic Seat Locking (Milestone 2)

### Step 2.1 — Pure Domain Helpers (Overlap, Server-Side Fare, PNR & QR Token)
```text
Read @docs/RULES.md (Sections 2.1, 2.3, 4.1) and @.agents/rules/project-standards.md.
Create and unit-test pure domain utilities in /server/src/utils/ (strict TypeScript, zero any):
1. segment-overlap.ts: implement `hasSegmentOverlap(existing: { fromOrder: number; toOrder: number }, req: { fromOrder: number; toOrder: number }): boolean` using `existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder`.
2. fare-calculator.ts: compute server-side `baseFarePerSeat`, `serviceCharge`, `vat`, and `totalFare` strictly from Train.routeStops (`distanceFromOrigin`) and Train.fareConfig (`ClassType`).
3. pnr-generator.ts: generate unique 10-character alphanumeric `PNR` and sign/verify `qrToken` using HMAC-SHA256.
Verify with `npm.cmd run typecheck` and unit tests, then mark these tasks [x] in @docs/ROADMAP.md.
```

### Step 2.2 — Train Search & Live Segment Seat Map API
```text
Read @docs/RULES.md (Sections 2.1, 2.2) and @docs/SCHEMA_AND_API.md (Section 3.2).
Implement the Train Search & Live Seat Map layer in /server/src/:
1. Zod query validators for `GET /api/v1/trains/search` and `GET /api/v1/trains/:scheduleId/seats`.
2. Service logic in /server/src/services/train.service.ts that computes available seat counts per ClassType and per-seat live status ("AVAILABLE" | "LOCKED" | "BOOKED") using `hasSegmentOverlap` and active lock check `(status === "CONFIRMED" || (status === "LOCKED" && lockExpiresAt > now))`.
3. Controller (/server/src/controllers/train.controller.ts) and Routes (/server/src/routes/train.routes.ts), mounted under `/api/v1/trains` in app.ts.
Run `npm.cmd run typecheck` and `npm.cmd run build` in /server, then mark the matching tasks [x] in @docs/ROADMAP.md.
```

### Step 2.3 — Atomic Seat Locking, Confirm, My Tickets & Cancel API
```text
Read @docs/RULES.md (Sections 2.2, 2.3, 4.1, 4.2) and @docs/SCHEMA_AND_API.md (Section 3.3).
Implement the Booking Engine in /server/src/:
1. Zod request validators (reject or ignore any client-sent fare/price fields; enforce max 4 seats).
2. /server/src/services/booking.service.ts using `withTransaction` (`session.withTransaction(...)`):
   - `lockSeats`: verify schedule is ACTIVE, enforce max 4 seats per user per schedule (LOCKED + CONFIRMED), detect segment overlap with active locks (`lockExpiresAt > now`) or CONFIRMED bookings -> throw `409 Conflict` (`SEAT_CONFLICT`) with `conflictingSeats`, calculate fare server-side, create `LOCKED` booking with `lockExpiresAt = now + 5 minutes`.
   - `confirmBooking`: verify ownership, verify `status === "LOCKED"` and `lockExpiresAt > now` (else `409`/`410 LOCK_EXPIRED`), re-verify no overlapping CONFIRMED booking, assign unique `pnr` and `qrToken`, `$unset: { lockExpiresAt: "" }`, set `status: "CONFIRMED"`.
   - `getMyTickets`: return the authenticated passenger's CONFIRMED & CANCELLED bookings.
   - `cancelBookingByPnr`: verify ownership and `now < schedule.departureAt`, set `status: "CANCELLED"`, `cancelledAt`, and server-computed `refundAmount`.
3. Controller & Routes mounted at `/api/v1/bookings`.
Run `npm.cmd run typecheck` in /server and mark the matching tasks [x] in @docs/ROADMAP.md.
```

### Step 2.4 — SSLCommerz Payment Integration (`/api/v1/payments/*`)
```text
Read @docs/RULES.md (Sections 1, 4.1, 4.2) and @docs/SCHEMA_AND_API.md (Sections 1.6 & 3.4).
Implement the SSLCommerz Payment module in /server/src/modules/payment/:
1. sslcommerz.client.ts: typed wrapper for SSLCommerz Sandbox/Live Session Initiate API and Order Validation API (`val_id` check).
2. payment.validator.ts & payment.service.ts:
   - `initiatePayment`: verify booking is `LOCKED`, owned by user, and `lockExpiresAt > now`; compute `amount` strictly from `Booking.fareBreakdown.totalFare`; create `Payments` record (`status: "INITIATED"`, unique `providerTransactionId`); return SSLCommerz `gatewayUrl`.
   - `handleSslcommerzIpn`: validate `val_id` server-to-server with SSLCommerz, verify `amount` and `currency === "BDT"`, and inside `withTransaction` mark `Payments` as `"PAID"` (saving `providerValidationId`, `bankTransactionId`, `cardType`, `paidAt`) and confirm `Booking` (`status: "CONFIRMED"`, `pnr`, `qrToken`, `$unset: { lockExpiresAt }`) if lock is still valid.
   - `getPayments`: return user's own payments (or all payments for `ADMIN`).
3. payment.controller.ts & payment.routes.ts wired into /server/src/routes/index.ts under `/payments`.
Run `npm.cmd run typecheck` in /server and mark the SSLCommerz task [x] in @docs/ROADMAP.md.
```

### Step 2.5 — Concurrency & Domain Automated Verification Suite
```text
Read @docs/RULES.md (Sections 2.1, 2.2, 2.3, 4.2).
Create /server/tests/concurrency.test.ts and run automated tests proving:
1. Simultaneous `Promise.all` lock requests by User A and User B on the exact same seat & overlapping segment result in exactly one `201 Created` and one `409 Conflict` (zero double-booking).
2. Segment reuse: booking `Dhaka -> Bhairab` leaves the same seat `AVAILABLE` for `Bhairab -> Sylhet`, while blocking `Dhaka -> Sylhet`.
3. Expired `LOCKED` records (`lockExpiresAt <= now`) no longer block new locks.
4. Enforcing the 4-seat maximum per user per schedule across multiple bookings.
Run the test suite and mark the Concurrency Test task [x] in @docs/ROADMAP.md.
```

---

## Phase 3: Better Auth & Admin RBAC APIs (Milestone 3)

### Step 3.1 — Better Auth Setup & Role Guard Middleware
```text
Read @docs/SCHEMA_AND_API.md (Sections 1.1 & 3.1) and @.agents/rules/project-standards.md.
1. Install `better-auth` in /server and configure /server/src/config/auth.ts using the MongoDB adapter with custom user fields (`phone`, `nid`, `role` defaulting to `"PASSENGER"`).
2. Mount Better Auth handler at `/api/auth/*` in /server/src/app.ts (before express.json() if required by Better Auth, or per Better Auth Express integration docs).
3. Create /server/src/middleware/auth.middleware.ts with `requireAuth` (`401 Unauthorized`) and `requireRole(...roles)` (`403 Forbidden`).
4. Protect all `/api/v1/bookings/*` routes with `requireAuth` and `requireRole("PASSENGER")`.
Run `npm.cmd run typecheck` and `npm.cmd run build` in /server, then mark the matching tasks [x] in @docs/ROADMAP.md.
```

### Step 3.2 — Admin Master Data APIs (`/api/v1/admin/*`)
```text
Read @docs/RULES.md (Section 3.2) and @docs/SCHEMA_AND_API.md (Section 3.4).
Implement the Admin module in /server/src/ protected by `requireAuth` and `requireRole("ADMIN")`:
1. Zod validators for creating/updating Stations, Trains (with sequential `StopOrder` & `CoachConfig` seats), and Daily Schedules (`ACTIVE` | `DELAYED` | `CANCELLED`).
2. Admin service, controller, and routes for:
   - `GET / POST /api/v1/admin/stations`, `PATCH /api/v1/admin/stations/:stationId`
   - `GET / POST /api/v1/admin/trains`, `PUT /api/v1/admin/trains/:trainId/coaches`
   - `GET / POST /api/v1/admin/schedules`, `PATCH /api/v1/admin/schedules/:scheduleId/status`
3. Handle duplicate codes/numbers/schedules with `409 Conflict`.
Run `npm.cmd run typecheck` and `npm.cmd run build` in /server, then mark all Milestone 3 tasks [x] in @docs/ROADMAP.md.
```

---

## Phase 4: Application UI/UX Design & Next.js Frontend (Milestone 4)

### Step 4.1 — UI/UX Design System & Layout Shell (Design First)
```text
Read @docs/RULES.md, @docs/SCHEMA_AND_API.md, and @.agents/rules/project-standards.md.
Design the visual identity and responsive App Router shell for RailSheba in /client:
- Aesthetic direction: crisp Bangladesh Railway-inspired emerald & slate palette, high-contrast typography, clean tabular numbers for fares, schedules, and countdown timers, and **inline SVG icons only** (zero external icon packages).
1. Complete /client/src/types/api.ts with all TypeScript interfaces matching SCHEMA_AND_API.md Section 3.
2. Create /client/src/lib/auth-client.ts (Better Auth React client) and /client/src/lib/utils.ts (currency BDT formatter, date/time formatter).
3. Build a responsive Navbar + Footer shell in /client/src/components/layout/Navbar.tsx and wire it into /client/src/app/layout.tsx (showing Login/Register, My Tickets, and Admin link for ADMIN users).
Run `npm.cmd run typecheck` and `npm.cmd run build` in /client, then mark the matching tasks [x] in @docs/ROADMAP.md.
```

### Step 4.2 — Authentication Pages (`/login` & `/register`)
```text
Read @docs/SCHEMA_AND_API.md (Section 3.1) and @.agents/rules/project-standards.md.
Create clean, accessible Auth pages in /client:
1. /client/src/app/(auth)/login/page.tsx (email + password login via Better Auth client, redirect on success, inline error feedback).
2. /client/src/app/(auth)/register/page.tsx (name, email, phone, password registration via Better Auth client).
Use inline SVG icons only and strict TypeScript (zero any).
Run `npm.cmd run build` and `npm.cmd run typecheck` in /client, then mark the Auth Pages task [x] in @docs/ROADMAP.md.
```

### Step 4.3 — Home Search Widget & Train Results Page (`/`, `/search`)
```text
Read @docs/RULES.md (Section 3.1) and @docs/SCHEMA_AND_API.md (Section 3.2).
Design and implement the Passenger Train Search experience in /client:
1. /client/src/components/search/SearchForm.tsx: From Station, To Station (with swap button using inline SVG), Journey Date picker, and validation preventing identical stations.
2. /client/src/components/search/TrainResultCard.tsx: Displays trainNumber, trainName, departure/arrival times, duration, distanceKm, and selectable ClassType cards (`SHOVON_CHAIR`, `SNIGDHA`, `AC_B`) with live `availableSeats` and server-provided `farePerSeat`.
3. Wire into /client/src/app/page.tsx and /client/src/app/search/page.tsx.
Run `npm.cmd run build` and `npm.cmd run typecheck` in /client, then mark the Search Flow task [x] in @docs/ROADMAP.md.
```

### Step 4.4 — Interactive Live Segment Seat Map (`/trains/[scheduleId]/seats`)
```text
Read @docs/RULES.md (Sections 2.1, 2.2, 2.3, 3.1) and @docs/SCHEMA_AND_API.md (Sections 3.2 & 3.3).
Design and build the Live Coach Seat Map experience in /client:
1. /client/src/components/seat-map/CoachTabs.tsx: switch between train coaches (`KA`, `KHA`, etc.) showing ClassType badge and available count.
2. /client/src/components/seat-map/SeatLegend.tsx & SeatGrid.tsx: realistic 2+2 / berth cabin grid layout with distinct visual states for `AVAILABLE`, `LOCKED`, `BOOKED`, and `SELECTED` (plus Window/Aisle/Berth hints using inline SVG).
3. Enforce max 4 selected seats in the UI, display estimated fare summary, call `POST /api/v1/bookings/lock`, handle `409 SEAT_CONFLICT` gracefully by refreshing the live map, and redirect to `/checkout/[bookingId]` on `201 Created`.
4. Wire everything into /client/src/app/trains/[scheduleId]/seats/page.tsx.
Run `npm.cmd run build` and `npm.cmd run typecheck` in /client, then mark the Seat Map task [x] in @docs/ROADMAP.md.
```

### Step 4.5 — 5-Minute Countdown Checkout (`/checkout/[bookingId]`)
```text
Read @docs/RULES.md (Sections 2.2, 3.1, 4.1) and @docs/SCHEMA_AND_API.md (Section 3.3).
Build the 5-Minute Countdown Checkout page in /client:
1. /client/src/components/checkout/CountdownTimer.tsx: live mm:ss countdown derived from server `lockExpiresAt` with visual urgency state under 60 seconds and expired handling.
2. /client/src/components/checkout/FareSummary.tsx: displays server-calculated `baseFarePerSeat`, `serviceCharge`, `vat`, and `totalFare`.
3. /client/src/app/checkout/[bookingId]/page.tsx: simulated payment confirmation form calling `POST /api/v1/bookings/confirm`, handling `LOCK_EXPIRED` cleanly, and redirecting to `/my-tickets` on success.
Run `npm.cmd run build` and `npm.cmd run typecheck` in /client, then mark the Checkout task [x] in @docs/ROADMAP.md.
```

### Step 4.6 — My Tickets, Printable QR E-Ticket & Cancellation (`/my-tickets`)
```text
Read @docs/RULES.md (Sections 2.3, 3.1) and @docs/SCHEMA_AND_API.md (Section 3.3).
Build the Ticket Management & QR E-Ticket experience in /client:
1. /client/src/components/tickets/QRCodeView.tsx: render verifiable QR code from `qrToken` (using an inline SVG QR generator or lightweight QR matrix helper — zero external icon packages).
2. /client/src/components/tickets/ETicketCard.tsx: boarding-pass style card showing `PNR`, train info, route segment, coach & seat numbers, `CONFIRMED`/`CANCELLED` badge, and print/download view.
3. /client/src/components/tickets/CancelDialog.tsx: confirmation modal calling `POST /api/v1/bookings/:pnr/cancel` and displaying `refundAmount`.
4. Wire into /client/src/app/my-tickets/page.tsx.
Run `npm.cmd run build` and `npm.cmd run typecheck` in /client, then mark the My Tickets task [x] in @docs/ROADMAP.md.
```

### Step 4.7 — Admin Dashboard (`/admin/stations`, `/admin/trains`, `/admin/schedules`)
```text
Read @docs/RULES.md (Section 3.2) and @docs/SCHEMA_AND_API.md (Section 3.4).
Build the Admin Management Portal in /client:
1. /client/src/app/admin/layout.tsx: ADMIN role guard and sidebar navigation with inline SVG icons.
2. /client/src/app/admin/stations/page.tsx: list, create, and toggle active status of Stations (`name`, `code`, `city`, `distanceFromOrigin`).
3. /client/src/app/admin/trains/page.tsx: list and create Trains with dynamic `routeStops` (`StopOrder`, `distanceFromOrigin`), `coaches` (`ClassType`, seat grid builder), and `fareConfig`.
4. /client/src/app/admin/schedules/page.tsx: create Daily Schedules and update status (`ACTIVE`, `DELAYED`, `CANCELLED`).
Run `npm.cmd run build` and `npm.cmd run typecheck` in /client, then mark the Admin Dashboard task [x] in @docs/ROADMAP.md.
```

---

## Phase 5: End-to-End Verification

### Step 5.1 — Full Stack Build & Smoke Test
```text
Run `/verify-build` to confirm both `/server` and `/client` pass `npm run build` and `tsc --noEmit` with zero errors.
Then verify the full end-to-end flow against a running MongoDB Replica Set:
1. Seed database (`Dhaka -> Bhairab -> Sylhet`, Parabat Express).
2. Search train -> lock seat for `Dhaka -> Bhairab` -> verify same seat remains `AVAILABLE` for `Bhairab -> Sylhet`.
3. Confirm booking -> verify `PNR` + QR E-Ticket -> cancel booking -> verify seat returns to `AVAILABLE`.
```
