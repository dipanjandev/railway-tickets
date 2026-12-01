# RailSheba — Implementation Roadmap & Build Plan

> **System Name:** RailSheba (Railway Ticket Booking System)  
> **Domain Reference:** `docs/RULES.md`  
> **Schema & API Reference:** `docs/SCHEMA_AND_API.md`

---

## 1. Dependency Map (কোন কাজের পর কোন কাজ হবে)

সিস্টেমটি ধাপে ধাপে এবং কোনো বাগ ছাড়াই তৈরি করার জন্য নিচের নির্ভরতা ক্রম (Dependency Order) কঠোরভাবে অনুসরণ করা হবে:

```text
[Step 1: Project Setup, Env & DB Connection]
                   │
                   ▼
[Step 2: Mongoose Models & Indexes (Users, Stations, Trains, Schedules, Bookings)]
                   │
                   ├───────────────────────────────┐
                   ▼                               ▼
[Step 3: Domain Helpers]             [Step 4: Seed Data (Dhaka-Bhairab-Sylhet)]
(Segment Overlap, Fare Calc, PNR)                  │
                   │                               │
                   └───────────────┬───────────────┘
                                   ▼
[Step 5: Core Search & Atomic Seat Locking Services + Concurrency Test]
                                   │
                                   ▼
[Step 6: Better Auth, RBAC Middleware & Admin APIs (/api/v1/admin/*)]
                                   │
                                   ▼
[Step 7: Verified Backend REST API Ready (Integration / API Verification)]
                                   │
                                   ▼
[Step 8: Next.js Frontend (Auth -> Search -> Seat Map -> 5-Min Checkout -> QR E-Ticket -> Admin)]
```

### কেন এই ক্রম (Order) বজায় রাখা জরুরি?
1. **Why Models Must Precede Search & Booking Services:**  
   Search এবং Booking সার্ভিসগুলো সরাসরি `Trains.routeStops` (`StopOrder`, `distanceFromOrigin`), `Schedules`, এবং `Bookings`-এর ওপর নির্ভর করে। বিশেষ করে `Bookings` মডেলে থাকা **MongoDB TTL Index (`lockExpiresAt`)**, **Segment Overlap Compound Index**, এবং **PNR Partial Unique Index** ডেটাবেসে আগে তৈরি না থাকলে অটো-রিলিজ বা atomic locking কাজ করবে না।
2. **Why Domain Helpers & Seed Data Precede Services:**  
   `hasSegmentOverlap()`, সার্ভার-সাইড `calculateFare()`, এবং বাস্তবসম্মত `Dhaka -> Bhairab -> Sylhet` (`Parabat Express`) টেস্ট ডেটা থাকলে সার্ভিস লেভেলের কোড লেখার সাথে সাথেই সরাসরি পরীক্ষা করা সম্ভব হয়।
3. **Why Backend APIs Must Be Verified Before Frontend Integration:**  
   Frontend-এ UI বানানোর আগেই Backend-এর কনকারেন্সি (একই সিটে দুই ইউজারের ক্লিক -> `409 Conflict`), ৫ মিনিটের লক মেয়াদ, ৪ সিটের সীমা এবং Better Auth রোল চেক (`PASSENGER` vs `ADMIN`) টেস্ট করে নিশ্চিত হতে হবে। এতে Frontend ইন্টিগ্রেশনের সময় API বা ডেটা ফরম্যাট সংক্রান্ত ঝামেলায় সময় নষ্ট হবে না।

---

## 2. Epics & Milestones (বড় ধাপ ও মাইলস্টোন)

| Milestone | Epic Name | Goal (লক্ষ্য ও ফলাফল) |
| :--- | :--- | :--- |
| **Milestone 1** | **Epic 1:** Backend Setup, Database Models & Seed Data | Express + TypeScript সার্ভার চালু করা, MongoDB কানেকশন, ৫টি Mongoose মডেল ও ক্রিটিক্যাল ইনডেক্স তৈরি এবং `Dhaka -> Bhairab -> Sylhet` রুটের টেস্ট ডেটা সিড করা। |
| **Milestone 2** | **Epic 2:** Core Search & Atomic Seat Locking Engine + Concurrency Test | Segment-ভিত্তিক ট্রেন সার্চ, লাইভ সিট ম্যাপ, MongoDB transaction দিয়ে atomic 5-minute `SeatLock`, পেমেন্ট কনফার্মেশন (`PNR` + QR), ক্যানসেলেশন এবং কনকারেন্সি টেস্ট পাস করানো। |
| **Milestone 3** | **Epic 3:** Better Auth & Admin RBAC APIs | Better Auth দিয়ে সাইন-আপ/লগইন/সেশন চালু করা, `PASSENGER` ও `ADMIN` রোল প্রটেকশন বসানো এবং অ্যাডমিনের জন্য Stations, Trains, Coaches ও Schedules ম্যানেজমেন্ট API তৈরি করা। |
| **Milestone 4** | **Epic 4:** Next.js Frontend Booking Flow, Countdown Checkout & QR E-Ticket | Next.js App Router + Tailwind CSS দিয়ে সম্পূর্ণ ইউজার জার্নি (Search -> Live Seat Map -> 5-Minute Countdown Checkout -> QR E-Ticket -> My Tickets Cancel) এবং Admin Dashboard তৈরি করা। |

---

## 3. Actionable Checklist (`[ ]`)

প্রতিটি মাইলস্টোনের অধীনে কাজগুলো এমনভাবে ভাগ করা হয়েছে যেন একবারে একটি করে ফাইল তৈরি ও ভেরিফাই করা যায়।

---

### Milestone 1: Backend Setup, Database Models & Seed Data (Epic 1)

**লক্ষ্য:** ব্যাকএন্ডের ভিত্তি ও MongoDB স্কিমা শতভাগ প্রস্তুত করা।

- [x] **Initialize `/server` Project Config (`server/package.json`, `server/tsconfig.json`, `server/.env.example`):**  
  Express, TypeScript, Mongoose, Zod, Better Auth এবং টেস্ট রানার ইনস্টল ও কনফিগার করা (`docs/SCHEMA_AND_API.md` Section 2 অনুযায়ী)।
- [x] **Create Typed Environment Loader (`server/src/config/env.ts`):**  
  Zod দিয়ে `PORT`, `MONGODB_URI`, `BETTER_AUTH_SECRET`, `QR_SIGNING_SECRET`, `CLIENT_URL` ভ্যালিডেট করা।
- [x] **Create MongoDB Connection & Transaction Helper (`server/src/config/db.ts`):**  
  Mongoose কানেকশন ও MongoDB Replica Set ট্রানজেকশন সাপোর্ট সেটআপ করা (`docs/RULES.md` Section 4.2)।
- [ ] **Create Custom Error Classes (`server/src/utils/api-error.ts`):**  
  `400`, `401`, `403`, `404`, এবং `409 Conflict` এরর হ্যান্ডেল করার জন্য স্ট্যান্ডার্ড `AppError` ক্লাস তৈরি করা (`docs/SCHEMA_AND_API.md` Section 3)।
- [ ] **Create Global Error & Zod Validation Middlewares (`server/src/middlewares/error.middleware.ts`, `server/src/middlewares/validate.middleware.ts`):**  
  প্রতিটি রেসপন্স `{ success: false, error: { code, message, details } }` ফরম্যাটে ফেরত দেওয়ার জন্য।
- [ ] **Implement `Users` Mongoose Model (`server/src/models/user.model.ts`):**  
  `role` (`"PASSENGER" | "ADMIN"`), `email` unique index ও `phone` sparse unique index সহ তৈরি করা (`docs/SCHEMA_AND_API.md` Section 1.1)।
- [ ] **Implement `Stations` Mongoose Model (`server/src/models/station.model.ts`):**  
  `code` unique index ও `{ name: 1, isActive: 1 }` index সহ তৈরি করা (`docs/SCHEMA_AND_API.md` Section 1.2)।
- [ ] **Implement `Trains` Mongoose Model (`server/src/models/train.model.ts`):**  
  `routeStops` (`StopOrder`, `distanceFromOrigin`), `coaches` (`ClassType`: `SHOVON_CHAIR`, `SNIGDHA`, `AC_B`), এবং `fareConfig` embedded schema সহ তৈরি করা (`docs/SCHEMA_AND_API.md` Section 1.3; `docs/RULES.md` Section 1 & 2.3)।
- [ ] **Implement `Schedules` Mongoose Model (`server/src/models/schedule.model.ts`):**  
  `{ trainId: 1, journeyDate: 1 }` unique compound index এবং `status` (`"ACTIVE" | "DELAYED" | "CANCELLED"`) সহ তৈরি করা (`docs/SCHEMA_AND_API.md` Section 1.4)।
- [ ] **Implement `Bookings` Mongoose Model & Critical Indexes (`server/src/modules/booking/booking.model.ts`):**  
  `lockExpiresAt`-এর ওপর MongoDB TTL index (`expireAfterSeconds: 0`, `partialFilterExpression: { status: "LOCKED" }`), Segment Overlap compound index, User Seat Limit index এবং `pnr` partial unique index যুক্ত করা (`docs/SCHEMA_AND_API.md` Section 1.5; `docs/RULES.md` Section 2.2)।
- [ ] **Implement `Payments` Mongoose Model for SSLCommerz (`server/src/modules/payment/payment.model.ts`):**  
  `bookingId`, `userId`, `provider` (`"SSLCOMMERZ"`), `providerTransactionId` (`unique`), `providerValidationId` (`sparse unique`), `status` (`"INITIATED" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED"`), `amount`, `currency`, `bankTransactionId`, `cardType`, `paidAt` ফিল্ড ও ইনডেক্স যুক্ত করা (`docs/SCHEMA_AND_API.md` Section 1.6)।
- [ ] **Create Database Seed Script (`server/src/scripts/seed.ts`):**  
  `Dhaka (1) -> Bhairab (2) -> Sylhet (3)` রুট, `Parabat Express` (`709`), ৩টি `ClassType`-এর কোচ, আজকের/আগামীকালের `Schedule`, এবং টেস্ট `ADMIN` ও `PASSENGER` অ্যাকাউন্ট তৈরি করা (`docs/RULES.md` Section 2.1)।

---

### Milestone 2: Core Search & Atomic Seat Locking Engine + Concurrency Test (Epic 2)

**লক্ষ্য:** সিস্টেমের সবচেয়ে জটিল ডোমেইন লজিক (Segment Overlap, 5-Minute Atomic Lock, Server-side Fare, Double-Booking Prevention) তৈরি এবং টেস্ট করে প্রমাণ করা।

- [ ] **Create Segment Overlap Pure Helper (`server/src/utils/segment-overlap.ts`):**  
  `existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder` ফর্মুলা ও ইউনিট লজিক ইমপ্লিমেন্ট করা (`docs/RULES.md` Section 2.1)।
- [ ] **Create Server-Side Fare Calculator (`server/src/utils/fare-calculator.ts`):**  
  `Train.routeStops`-এর `distanceFromOrigin` এবং `fareConfig[ClassType]` ব্যবহার করে `baseFarePerSeat`, `serviceCharge`, `vat`, `totalFare` হিসাব করা (`docs/RULES.md` Section 2.3 & 4.1)।
- [ ] **Create PNR & QR Token Generator (`server/src/utils/pnr-generator.ts`):**  
  10-character unique `PNR` এবং HMAC/JWT-ভিত্তিক verifiable `qrToken` তৈরি করা (`docs/RULES.md` Section 1 & 3.1)।
- [ ] **Create Train Search & Seat Map Validators (`server/src/modules/trains/train.validator.ts`):**  
  `GET /api/v1/trains/search` এবং `GET /api/v1/trains/:scheduleId/seats` query params ভ্যালিডেশনের জন্য Zod স্কিমা (`docs/SCHEMA_AND_API.md` Section 3.2)।
- [ ] **Implement Train Search & Live Seat Map Service (`server/src/modules/trains/train.service.ts`):**  
  Segment overlap এবং `status === "CONFIRMED" || (status === "LOCKED" && lockExpiresAt > now)` ফিল্টার ব্যবহার করে প্রতি `ClassType`-এ খালি সিটের সংখ্যা ও লাইভ সিট ম্যাপ (`AVAILABLE` / `LOCKED` / `BOOKED`) হিসাব করা (`docs/RULES.md` Section 2.1 & 2.2)।
- [ ] **Create Train Controller & Routes (`server/src/modules/trains/train.controller.ts`, `server/src/modules/trains/train.routes.ts`):**  
  `GET /api/v1/trains/search` এবং `GET /api/v1/trains/:scheduleId/seats` endpoint এক্সপোজ করা (`docs/SCHEMA_AND_API.md` Section 3.2)।
- [ ] **Create Booking Validators (`server/src/modules/bookings/booking.validator.ts`):**  
  `lock` (সর্বোচ্চ ৪টি সিট, কোনো client-sent fare ফিল্ড গ্রহণ করবে না), `confirm`, এবং `cancel` রিকোয়েস্ট ভ্যালিডেশন (`docs/RULES.md` Section 2.3 & 4.1; `docs/SCHEMA_AND_API.md` Section 3.3)।
- [ ] **Implement Atomic Booking & Seat Locking Service (`server/src/modules/bookings/booking.service.ts`):**  
  - `lockSeats`: MongoDB `session.withTransaction()`-এর ভেতরে প্রতি `Schedule`-এ ইউজারের max 4 seats লিমিট চেক, segment overlap চেক, `409 Conflict` (`SEAT_CONFLICT`) থ্রো করা, সার্ভার-সাইড ভাড়া হিসাব এবং `lockExpiresAt = now + 5 minutes` দিয়ে `LOCKED` ডকুমেন্ট সেভ করা (`docs/RULES.md` Section 2.2, 2.3, 4.1, 4.2)।
  - `confirmBooking`: লকের ownership ও `lockExpiresAt > now` যাচাই করে `status: "CONFIRMED"`, `pnr`, `qrToken` সেট করা এবং `lockExpiresAt` `$unset` করা (`docs/SCHEMA_AND_API.md` Section 1.5 & 3.3)।
  - `getMyTickets` & `cancelBookingByPnr`: টিকিট তালিকা এবং `departureAt`-এর আগে `CONFIRMED` টিকিট `CANCELLED` করে সিট রিলিজ ও `refundAmount` হিসাব করা (`docs/RULES.md` Section 2.3)।
- [ ] **Create Booking Controller & Routes (`server/src/modules/booking/booking.controller.ts`, `server/src/modules/booking/booking.route.ts`):**  
  `POST /api/v1/bookings/lock`, `POST /api/v1/bookings/confirm`, `GET /api/v1/bookings/my-tickets`, এবং `POST /api/v1/bookings/:pnr/cancel` যুক্ত করা (`docs/SCHEMA_AND_API.md` Section 3.3)।
- [ ] **Implement SSLCommerz Payment Client, Service & Routes (`server/src/modules/payment/sslcommerz.client.ts`, `server/src/modules/payment/payment.service.ts`, `server/src/modules/payment/payment.controller.ts`, `server/src/modules/payment/payment.routes.ts`):**  
  `POST /api/v1/payments/initiate` (সার্ভার-সাইড `amount` দিয়ে সেশন শুরু), `POST /api/v1/payments/sslcommerz/ipn` (`providerValidationId` দিয়ে SSLCommerz Validation API ভেরিফাই করে atomic transaction-এ `Payments` `PAID` ও `Booking` `CONFIRMED` করা), এবং `GET /api/v1/payments` যুক্ত করা (`docs/SCHEMA_AND_API.md` Section 1.6 & 3.4)।
- [ ] **Write & Pass Concurrency + Domain Automated Tests (`server/tests/concurrency.test.ts`):**  
  - `Promise.all` দিয়ে দুইজন ইউজারের ঠিক একই মুহূর্তে একই `Seat` লক করার চেষ্টা টেস্ট করা (১ জন `201 Created`, ১ জন `409 Conflict`) (`docs/RULES.md` Section 4.2)।
  - `Dhaka -> Bhairab` বুক থাকার পরও `Bhairab -> Sylhet` বুক করা যায় কি না এবং `Dhaka -> Sylhet` ব্লক হয় কি না তা যাচাই করা (`docs/RULES.md` Section 2.1)।
  - `lockExpiresAt` অতীত হয়ে গেলে সিট অটোমেটিকভাবে আবার `AVAILABLE` দেখায় কি না এবং ৫ম সিট বুক করতে চাইলে ব্লক করে কি না তা ভেরিফাই করা (`docs/RULES.md` Section 2.2 & 2.3)।

---

### Milestone 3: Better Auth & Admin RBAC APIs (Epic 3)

**লক্ষ্য:** ইউজার অথেনটিকেশন, Role-Based Access Control (`PASSENGER` vs `ADMIN`), এবং অ্যাডমিন মাস্টার ডেটা ম্যানেজমেন্ট API সম্পন্ন করা।

- [ ] **Configure Better Auth (`server/src/config/auth.ts`):**  
  MongoDB adapter সহ Better Auth সেটআপ করা, custom user fields (`phone`, `nid`, `role` default `"PASSENGER"`) ডিফাইন করা (`docs/SCHEMA_AND_API.md` Section 1.1 & 3.1)।
- [ ] **Create Auth & Role Guard Middlewares (`server/src/middlewares/auth.middleware.ts`):**  
  Better Auth সেশন থেকে `req.user` অ্যাটাচ করা (`401 Unauthorized`), এবং `requireRole("PASSENGER" | "ADMIN")` দিয়ে অনুমোদন চেক করা (`403 Forbidden`) (`docs/RULES.md` Section 3 & 4.1)।
- [ ] **Protect Booking Routes with `requireRole("PASSENGER")` (`server/src/modules/bookings/booking.routes.ts`):**  
  লগইন ছাড়া বা অন্য ইউজারের বুকিং/PNR অ্যাক্সেস বন্ধ করা (`docs/RULES.md` Section 4.1)।
- [ ] **Create Admin Validators (`server/src/modules/admin/admin.validator.ts`):**  
  Station, Train (`routeStops` ক্রমিক `StopOrder` ও `coaches` সিট বিন্যাস), এবং Daily Schedule-এর জন্য Zod ভ্যালিডেশন স্কিমা (`docs/SCHEMA_AND_API.md` Section 3.4)।
- [ ] **Implement Admin Service (`server/src/modules/admin/admin.service.ts`):**  
  Stations CRUD, Trains & Coaches CRUD (`DUPLICATE_STATION_CODE`, `DUPLICATE_TRAIN_NUMBER` হ্যান্ডলিং), এবং Daily Schedules তৈরি ও `status` (`ACTIVE` / `DELAYED` / `CANCELLED`) আপডেট লজিক (`docs/RULES.md` Section 3.2; `docs/SCHEMA_AND_API.md` Section 3.4)।
- [ ] **Create Admin Controller & Routes (`server/src/modules/admin/admin.controller.ts`, `server/src/modules/admin/admin.routes.ts`):**  
  `/api/v1/admin/stations`, `/api/v1/admin/trains`, `/api/v1/admin/trains/:trainId/coaches`, এবং `/api/v1/admin/schedules` endpoint-গুলো `requireRole("ADMIN")` দিয়ে প্রটেক্ট করা (`docs/SCHEMA_AND_API.md` Section 3.4)।
- [ ] **Wire Up Express App & Server Bootstrap (`server/src/app.ts`, `server/src/server.ts`):**  
  CORS (`credentials: true`), `/api/auth/*` Better Auth handler, `/api/v1/trains`, `/api/v1/bookings`, `/api/v1/admin` রাউট এবং global error middleware যুক্ত করে সম্পূর্ণ API ভেরিফাই করা (`docs/SCHEMA_AND_API.md` Section 2 & 3)।

---

### Milestone 4: Next.js Frontend Booking Flow, Countdown Checkout & QR E-Ticket (Epic 4)

**লক্ষ্য:** `PASSENGER` ও `ADMIN`-এর জন্য পরিচ্ছন্ন, রেসপন্সিভ ও রিয়েল-টাইম Frontend অ্যাপ তৈরি এবং ভেরিফায়েড Backend API-এর সাথে সংযুক্ত করা।

- [x] **Initialize `/client` Next.js App Router Project (`client/package.json`, `client/tsconfig.json`, `client/next.config.ts`):**  
  Next.js App Router, TypeScript, Tailwind CSS এবং QR কোড রেন্ডারিং প্যাকেজ সেটআপ করা (`docs/SCHEMA_AND_API.md` Section 2)।
- [ ] **Define Shared API TypeScript Types (`client/src/types/api.ts`):**  
  Backend REST API contract অনুযায়ী request/response interfaces (`ClassType`, `SeatStatus`, `Booking`, `ScheduleSearchResult`) ডিফাইন করা (`docs/SCHEMA_AND_API.md` Section 3)।
- [ ] **Create Better Auth Client & Typed API Wrapper (`client/src/lib/auth-client.ts`, `client/src/lib/api-client.ts`):**  
  HTTP-only cookie সহ API কল এবং সার্ভার এরর (`409 SEAT_CONFLICT`, `LOCK_EXPIRED`) হ্যান্ডেল করা (`docs/SCHEMA_AND_API.md` Section 2)।
- [ ] **Build Root Layout & Navigation (`client/src/app/layout.tsx`, `client/src/lib/utils.ts`):**  
  ইউজার সেশন অনুযায়ী Navbar-এ `Login`, `My Tickets`, এবং `ADMIN` হলে `Admin Panel` লিংক দেখানো।
- [ ] **Build Auth Pages (`client/src/app/(auth)/login/page.tsx`, `client/src/app/(auth)/register/page.tsx`):**  
  Better Auth ব্যবহার করে যাত্রী রেজিস্ট্রেশন ও লগইন ফর্ম (`docs/SCHEMA_AND_API.md` Section 3.1)।
- [ ] **Build Home & Train Search Flow (`client/src/components/search/SearchForm.tsx`, `client/src/components/search/TrainResultCard.tsx`, `client/src/app/page.tsx`, `client/src/app/search/page.tsx`):**  
  `fromStation`, `toStation`, `journeyDate` দিয়ে সার্চ এবং প্রতি `ClassType`-এ live `availableSeats` ও `farePerSeat` প্রদর্শন (`docs/RULES.md` Section 3.1; `docs/SCHEMA_AND_API.md` Section 3.2)।
- [ ] **Build Live Segment Seat Map (`client/src/components/seat-map/CoachTabs.tsx`, `client/src/components/seat-map/SeatGrid.tsx`, `client/src/components/seat-map/SeatLegend.tsx`, `client/src/app/trains/[scheduleId]/seats/page.tsx`):**  
  `AVAILABLE`, `LOCKED`, `BOOKED` রঙ-ভিত্তিক সিট ম্যাপ, সর্বোচ্চ ৪টি সিট সিলেকশন লিমিট (UI guard), এবং `POST /api/v1/bookings/lock` কল করে চেকআউটে যাওয়া (`docs/RULES.md` Section 2.3 & 3.1)।
- [ ] **Build 5-Minute Countdown Checkout (`client/src/components/checkout/CountdownTimer.tsx`, `client/src/components/checkout/FareSummary.tsx`, `client/src/app/checkout/[bookingId]/page.tsx`):**  
  সার্ভারের `lockExpiresAt` অনুযায়ী রিয়েল-টাইম ৫ মিনিটের কাউন্টডাউন টাইমার, সার্ভার-ক্যালকুলেটেড `fareBreakdown` ডিসপ্লে, এবং পেমেন্ট কনফার্ম (`POST /api/v1/bookings/confirm`) ও মেয়াদ শেষ হলে auto-redirect (`docs/RULES.md` Section 2.2 & 3.1)।
- [ ] **Build My Tickets, QR E-Ticket & Cancellation UI (`client/src/components/tickets/QRCodeView.tsx`, `client/src/components/tickets/ETicketCard.tsx`, `client/src/components/tickets/CancelDialog.tsx`, `client/src/app/my-tickets/page.tsx`):**  
  `PNR`, `qrToken` থেকে QR Code প্রদর্শন ও প্রিন্ট/ডাউনলোড ভিউ এবং `POST /api/v1/bookings/:pnr/cancel` ডায়ালগ (`docs/RULES.md` Section 2.3 & 3.1)।
- [ ] **Build Admin Dashboard Pages (`client/src/app/admin/layout.tsx`, `client/src/app/admin/stations/page.tsx`, `client/src/app/admin/trains/page.tsx`, `client/src/app/admin/schedules/page.tsx`):**  
  শুধুমাত্র `ADMIN` রোলের জন্য Stations, Trains & Coaches (`StopOrder`, `ClassType`), এবং Daily Schedules ম্যানেজমেন্ট প্যানেল (`docs/RULES.md` Section 3.2; `docs/SCHEMA_AND_API.md` Section 3.4)।
