# RailSheba — Database Schema, System Architecture & REST API Contract

> **System Name:** RailSheba (Railway Ticket Booking System)  
> **Database:** MongoDB (Mongoose ODM)  
> **Backend Stack:** Express + TypeScript + Mongoose + Zod + Better Auth  
> **Frontend Stack:** Next.js (App Router) + TypeScript + Tailwind CSS  
> **Reference:** `docs/RULES.md`

---

## 1. Database Collections (ডেটাবেস কালেকশনসমূহ)

`docs/RULES.md`-এর সমস্ত ডোমেইন নিয়ম এবং **SSLCommerz** পেমেন্ট গেটওয়ে ইন্টিগ্রেশন বাস্তবায়নের জন্য আমাদের MongoDB ডেটাবেসে মূলত ৬টি কালেকশন থাকবে: `Users`, `Stations`, `Trains`, `Schedules`, `Bookings`, এবং `Payments`।

> **Architectural Design Note (`SeatLock` + `Booking` Unified Collection):**  
> আলাদা `SeatLocks` কালেকশন না বানিয়ে আমরা `Bookings` কালেকশনের ভেতরেই `status: "LOCKED" | "CONFIRMED" | "CANCELLED"` ব্যবহার করব। এতে একটি মাত্র query এবং transaction-এর মাধ্যমে সিটের overlap চেক করা এবং `LOCKED` থেকে `CONFIRMED`-এ রূপান্তর করা অনেক সহজ ও নিরাপদ হয়।

*(নোট: Better Auth তার সেশন ও অথেনটিকেশন টোকেন পরিচালনার জন্য পাশাপাশি `sessions`, `accounts`, এবং `verifications` নামের সহায়ক কালেকশন স্বয়ংক্রিয়ভাবে ম্যানেজ করবে।)*

---

### 1.1 `Users` Collection

সিস্টেমের সকল `PASSENGER`, `OPERATOR` এবং `ADMIN` ব্যবহারকারীর তথ্য এই কালেকশনে সংরক্ষিত থাকবে।

| Field | TypeScript Type | Required | Description (সহজ বাংলা ব্যাখ্যা) |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Yes (Auto) | প্রতিটি ইউজারের unique MongoDB ID। |
| `name` | `string` | Yes | ইউজারের পূর্ণ নাম। |
| `email` | `string` | Yes | লগইন ও ই-টিকিট পাঠানোর জন্য unique ইমেইল অ্যাড্রেস। |
| `emailVerified` | `boolean` | Yes (Default: `false`) | Better Auth দ্বারা ইমেইল ভেরিফিকেশন স্ট্যাটাস। |
| `image` | `string \| null` | No | প্রোফাইল ছবির URL (ঐচ্ছিক)। |
| `phone` | `string` | Yes | যাত্রীর মোবাইল নম্বর (ই-টিকিট ও যোগাযোগের জন্য)। |
| `nid` | `string` | No | জাতীয় পরিচয়পত্র নম্বর (ঐচ্ছিক ভেরিফিকেশনের জন্য)। |
| `role` | `"PASSENGER" \| "OPERATOR" \| "ADMIN"` | Yes (Default: `"PASSENGER"`) | Role-based access control-এর জন্য ইউজারের ভূমিকা। |
| `createdAt` | `Date` | Yes (Auto) | অ্যাকাউন্ট তৈরির সময়। |
| `updatedAt` | `Date` | Yes (Auto) | সর্বশেষ আপডেটের সময়। |

**Relationships & Indexes (`Users`):**
- **Unique Index:** `{ email: 1 }` (`unique: true`) — একই ইমেইলে একাধিক অ্যাকাউন্ট প্রতিরোধ করবে।
- **Index:** `{ phone: 1 }` (`unique: true`, `sparse: true`) — দ্রুত মোবাইল নম্বর দিয়ে ইউজার খুঁজে পেতে।

---

### 1.2 `Stations` Collection

রেলওয়ের সকল স্টেশনের মাস্টার তালিকা।

| Field | TypeScript Type | Required | Description (সহজ বাংলা ব্যাখ্যা) |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Yes (Auto) | স্টেশনের unique MongoDB ID। |
| `name` | `string` | Yes | স্টেশনের পূর্ণ নাম (যেমন: `"Dhaka"`, `"Bhairab"`, `"Sylhet"`)। |
| `code` | `string` | Yes | স্টেশনের সংক্ষিপ্ত unique কোড, uppercase (যেমন: `"DAC"`, `"BHB"`, `"SYL"`)। |
| `city` | `string` | Yes | স্টেশনটি কোন শহরে অবস্থিত। |
| `distanceFromOrigin` | `number` | No (Default: `0`) | প্রধান করিডোর/রেফারেন্স থেকে স্টেশনের সাধারণ দূরত্ব (km), প্রদর্শনের সুবিধার্থে। *(রুট-ভিত্তিক সঠিক দূরত্ব প্রতিটি `Train`-এর `routeStops`-এ সংরক্ষিত থাকবে।)* |
| `isActive` | `boolean` | Yes (Default: `true`) | স্টেশনটি বর্তমানে চালু আছে কি না (soft-disable করার জন্য)। |
| `createdAt` | `Date` | Yes (Auto) | তৈরির সময়। |
| `updatedAt` | `Date` | Yes (Auto) | আপডেটের সময়। |

**Relationships & Indexes (`Stations`):**
- **Unique Index:** `{ code: 1 }` (`unique: true`) — প্রতিটি স্টেশন কোড অবশ্যই স্বতন্ত্র হবে।
- **Index:** `{ name: 1, isActive: 1 }` — সার্চ ড্রপডাউনে সক্রিয় স্টেশন দ্রুত লোড করার জন্য।

---

### 1.3 `Trains` Collection

প্রতিটি ট্রেনের সাধারণ তথ্য, রুট (`StopOrder`), এবং বগি (`Coach` ও `Seat`) বিন্যাস এখানে সংরক্ষিত থাকে।

| Field | TypeScript Type | Required | Description (সহজ বাংলা ব্যাখ্যা) |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Yes (Auto) | ট্রেনের unique MongoDB ID। |
| `trainNumber` | `string` | Yes | ট্রেনের অফিশিয়াল নম্বর (যেমন: `"709"`)। |
| `name` | `string` | Yes | ট্রেনের নাম (যেমন: `"Parabat Express"`)। |
| `routeStops` | `RouteStop[]` | Yes | ট্রেনটি যেসব স্টেশনে থামবে তার ক্রমিক তালিকা (নিচে sub-schema দেখুন)। |
| `coaches` | `CoachConfig[]` | Yes | ট্রেনের সবগুলো বগি ও তাদের সিট বিন্যাসের তালিকা (নিচে sub-schema দেখুন)। |
| `fareConfig` | `Record<ClassType, FareRule>` | Yes | প্রতি `ClassType` (`SHOVON_CHAIR`, `SNIGDHA`, `AC_B`)-এর জন্য `{ ratePerKm: number, minimumFare: number }`। |
| `isActive` | `boolean` | Yes (Default: `true`) | ট্রেনটি বর্তমানে চালু আছে কি না। |
| `createdAt` | `Date` | Yes (Auto) | তৈরির সময়। |
| `updatedAt` | `Date` | Yes (Auto) | আপডেটের সময়। |

#### Embedded Sub-Schemas in `Trains`:
- **`RouteStop`:**
  - `stationId`: `Types.ObjectId` (Required, **Ref -> `Stations`**) — কোন স্টেশনে থামবে।
  - `stopOrder`: `number` (Required, integer >= 1) — রুটে স্টেশনের ক্রমিক নম্বর (`1, 2, 3...`)।
  - `arrivalTimeOffsetMins`: `number | null` (Required) — যাত্রা শুরুর সময় থেকে কত মিনিট পর ট্রেন এই স্টেশনে পৌঁছাবে (প্রথম স্টেশনে `null`)।
  - `departureTimeOffsetMins`: `number | null` (Required) — যাত্রা শুরুর সময় থেকে কত মিনিট পর এই স্টেশন ছাড়বে (শেষ স্টেশনে `null`)।
  - `distanceFromOrigin`: `number` (Required, >= 0) — ট্রেনের শুরুর স্টেশন থেকে এই স্টেশন পর্যন্ত দূরত্ব (km); ডাইনামিক ভাড়া হিসাবের মূল ভিত্তি।
- **`CoachConfig`:**
  - `coachName`: `string` (Required, যেমন: `"KA"`, `"KHA"`) — বগির নাম।
  - `classType`: `"SHOVON_CHAIR" | "SNIGDHA" | "AC_B"` (Required) — বগির আসনের শ্রেণি।
  - `totalSeats`: `number` (Required) — এই বগিতে মোট সিট সংখ্যা।
  - `seats`: `Array<{ seatNumber: string; row: number; col: number; seatType: "WINDOW" | "AISLE" | "BERTH" }>` (Required) — সিট ম্যাপ দেখানোর জন্য প্রতিটি আসনের অবস্থান ও নাম (যেমন `"KA-1"`, `"KA-2"`)।

**Relationships & Indexes (`Trains`):**
- **Unique Index:** `{ trainNumber: 1 }` (`unique: true`)।
- **Multikey Index:** `{ "routeStops.stationId": 1, isActive: 1 }` — নির্দিষ্ট স্টেশন দিয়ে কোন কোন ট্রেন যায় তা দ্রুত খুঁজে বের করার জন্য।

---

### 1.4 `Schedules` Collection

নির্দিষ্ট তারিখে একটি `Train`-এর বাস্তব যাত্রার সূচি (trip instance)।

| Field | TypeScript Type | Required | Description (সহজ বাংলা ব্যাখ্যা) |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Yes (Auto) | নির্দিষ্ট দিনের যাত্রার unique ID। |
| `trainId` | `Types.ObjectId` | Yes (**Ref -> `Trains`**) | কোন ট্রেনের শিডিউল। |
| `journeyDate` | `string` | Yes | যাত্রার তারিখ (`"YYYY-MM-DD"` ফরম্যাটে, যেমন `"2026-12-01"`)। টাইমজোন বিভ্রান্তি এড়াতে স্ট্রিং ফরম্যাট ব্যবহার করা হয়েছে। |
| `departureAt` | `Date` | Yes | প্রথম স্টেশন থেকে ট্রেন ছাড়ার প্রকৃত UTC Timestamp (ক্যানসেলেশন সময়সীমা চেক করার জন্য)। |
| `status` | `"ACTIVE" \| "DELAYED" \| "CANCELLED"` | Yes (Default: `"ACTIVE"`) | ওই দিনের ট্রিপের বর্তমান অবস্থা। |
| `createdAt` | `Date` | Yes (Auto) | তৈরির সময়। |
| `updatedAt` | `Date` | Yes (Auto) | আপডেটের সময়। |

**Relationships & Indexes (`Schedules`):**
- **Unique Compound Index:** `{ trainId: 1, journeyDate: 1 }` (`unique: true`) — একই ট্রেনের একই তারিখে ভুলবশত দুটি ডুপ্লিকেট শিডিউল তৈরি হওয়া আটকাবে।
- **Query Index:** `{ journeyDate: 1, status: 1 }` — নির্দিষ্ট তারিখের সক্রিয় ট্রেন সার্চ করার জন্য।

---

### 1.5 `Bookings` Collection (Handles both `SeatLock` & `Booking`)

সিট লক (`LOCKED`), কনফার্মড টিকিট (`CONFIRMED`), এবং বাতিল টিকিট (`CANCELLED`)—সবই এই কালেকশনে থাকবে।

| Field | TypeScript Type | Required | Description (সহজ বাংলা ব্যাখ্যা) |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Yes (Auto) | প্রতিটি বুকিং/লকের unique ID। |
| `pnr` | `string \| undefined` | Conditional | শুধুমাত্র `CONFIRMED` বা `CANCELLED` হলে তৈরি হওয়া unique 10-character alphanumeric code (যেমন `"RS8K4M92PL"`)। `LOCKED` অবস্থায় এটি থাকবে না। |
| `userId` | `Types.ObjectId` | Yes (**Ref -> `Users`**) | যে `PASSENGER` সিটটি লক বা বুক করেছেন। |
| `scheduleId` | `Types.ObjectId` | Yes (**Ref -> `Schedules`**) | কোন দিনের কোন যাত্রার জন্য বুকিং। |
| `trainId` | `Types.ObjectId` | Yes (**Ref -> `Trains`**) | ট্রেনের রেফারেন্স (দ্রুত রিপোর্ট ও ডিসপ্লের জন্য)। |
| `fromStationId` | `Types.ObjectId` | Yes (**Ref -> `Stations`**) | যাত্রা শুরুর স্টেশন। |
| `toStationId` | `Types.ObjectId` | Yes (**Ref -> `Stations`**) | গন্তব্য স্টেশন। |
| `fromOrder` | `number` | Yes | শুরুর স্টেশনের `StopOrder` (Overlap ফর্মুলার জন্য)। |
| `toOrder` | `number` | Yes | গন্তব্য স্টেশনের `StopOrder` (`toOrder > fromOrder` বাধ্যতামূলক)। |
| `coachName` | `string` | Yes | নির্বাচিত বগির নাম (যেমন `"KA"`)। |
| `classType` | `"SHOVON_CHAIR" \| "SNIGDHA" \| "AC_B"` | Yes | নির্বাচিত আসনের শ্রেণি। |
| `seatNumbers` | `string[]` | Yes | নির্বাচিত সিটগুলোর তালিকা (সর্বোচ্চ ৪টি, যেমন `["KA-1", "KA-2"]`)। |
| `seatCount` | `number` | Yes | মোট সিট সংখ্যা (`1` থেকে `4` এর মধ্যে)। |
| `fareBreakdown` | `FareBreakdown` | Yes | সার্ভার-ক্যালকুলেটেড ভাড়ার বিবরণ: `{ baseFarePerSeat: number, serviceCharge: number, vat: number, totalFare: number }`। |
| `status` | `"LOCKED" \| "CONFIRMED" \| "CANCELLED"` | Yes | বুকিংয়ের বর্তমান অবস্থা। |
| `lockExpiresAt` | `Date \| undefined` | Conditional | `status === "LOCKED"` হলে এটি বাধ্যতামূলক (`now + 5 minutes`)। `CONFIRMED` হলে এই ফিল্ডটি মুছে (`$unset`) ফেলা হয়। |
| `paymentRef` | `string \| undefined` | Conditional | পেমেন্ট সম্পন্ন হলে পেমেন্ট গেটওয়ের transaction ID। |
| `qrToken` | `string \| undefined` | Conditional | ই-টিকিট QR code-এ এমবেড করার জন্য signed/verifiable টোকেন। |
| `cancelledAt` | `Date \| undefined` | No | টিকিট বাতিল করার সময়। |
| `refundAmount` | `number \| undefined` | No | ক্যানসেলেশনের পর ফেরতযোগ্য টাকার পরিমাণ। |
| `createdAt` | `Date` | Yes (Auto) | লক/বুকিং তৈরির সময়। |
| `updatedAt` | `Date` | Yes (Auto) | সর্বশেষ আপডেটের সময়। |

**Critical Indexes (`Bookings`):**

1. **MongoDB TTL Index (5-Minute Auto-Release):**
   ```ts
   { lockExpiresAt: 1 },
   {
     expireAfterSeconds: 0,
     partialFilterExpression: { status: "LOCKED" }
   }
   ```
   - **কাজের ধরন:** কোনো সিট `LOCKED` হওয়ার পর `lockExpiresAt` সময় পার হয়ে গেলে MongoDB নিজে থেকেই ওই আনপেইড ডকুমেন্টটি ডিলিট করে সিট রিলিজ করে দেবে। `partialFilterExpression: { status: "LOCKED" }` থাকায় `CONFIRMED` বা `CANCELLED` টিকিট কখনোই ডিলিট হবে না।
   - *Important Concurrency Safeguard:* যেহেতু MongoDB-র TTL background thread প্রতি ~60 সেকেন্ড পরপর চলে, তাই সার্ভারের সব availability এবং overlap query-তে অবশ্যই `(status === "CONFIRMED" || (status === "LOCKED" && lockExpiresAt > new Date()))` শর্তটি চেক করতে হবে, যাতে ঠিক ৫ মিনিট শেষ হওয়ার সেকেন্ডেই সিটটি অন্যদের জন্য `AVAILABLE` হয়ে যায়।

2. **Segment Overlap & Seat Lookup Index:**
   ```ts
   { scheduleId: 1, status: 1, seatNumbers: 1, fromOrder: 1, toOrder: 1 }
   ```
   - **কাজের ধরন:** লাইভ সিট ম্যাপ লোড করা এবং লক করার সময় `existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder` ফর্মুলা দিয়ে মুহূর্তের মধ্যে ওভারল্যাপ চেক করতে সাহায্য করে।

3. **User Seat Limit Index (Max 4 Seats per User per Schedule):**
   ```ts
   { scheduleId: 1, userId: 1, status: 1 }
   ```
   - **কাজের ধরন:** একজন যাত্রী নির্দিষ্ট `Schedule`-এ আগে থেকেই কয়টি সিট লক বা কনফার্ম করে রেখেছেন তা দ্রুত গণনা করতে।

4. **PNR Unique Partial Index:**
   ```ts
   { pnr: 1 },
   {
     unique: true,
     partialFilterExpression: { pnr: { $exists: true, $type: "string" } }
   }
   ```
   - **কাজের ধরন:** প্রতিটি কনফার্মড টিকিটের `pnr` unique রাখবে, কিন্তু `LOCKED` ডকুমেন্টগুলোতে `pnr` না থাকায় কোনো duplicate-null error দেবে না।

5. **My Tickets History Index:**
   ```ts
   { userId: 1, createdAt: -1 }
   ```

---

### 1.6 `Payments` Collection (SSLCommerz Payment Gateway Integration)

`Bookings`-এ সিট `LOCKED` হওয়ার পর যাত্রী যখন **SSLCommerz** দিয়ে টাকা পরিশোধ করেন, তখন প্রতিটি পেমেন্ট চেষ্টার (attempt) সম্পূর্ণ তথ্য ও গেটওয়ে ভ্যালিডেশন রেকর্ড এই কালেকশনে সংরক্ষিত থাকে।

| Field | TypeScript Type | Required | Description (সহজ বাংলা ব্যাখ্যা) |
| :--- | :--- | :--- | :--- |
| `_id` | `Types.ObjectId` | Yes (Auto) | প্রতিটি পেমেন্ট রেকর্ডের unique MongoDB ID। |
| `bookingId` | `Types.ObjectId` | Yes (**Ref -> `Bookings`**) | কোন বুকিংয়ের বিপরীতে এই পেমেন্ট করা হচ্ছে। |
| `userId` | `Types.ObjectId` | Yes (**Ref -> `Users`**) | যে `PASSENGER` পেমেন্টটি শুরু করেছেন (ownership চেকের জন্য)। |
| `provider` | `"SSLCOMMERZ"` | Yes (Default: `"SSLCOMMERZ"`) | কোন পেমেন্ট গেটওয়ের মাধ্যমে লেনদেন হচ্ছে। |
| `providerTransactionId` | `string` | Yes | আমাদের সার্ভার থেকে তৈরি unique transaction ID (যেমন `"RS_TXN_1733069000_A1B2"`), যা SSLCommerz-এ `tran_id` হিসেবে পাঠানো হয়। |
| `providerValidationId` | `string \| undefined` | Conditional | পেমেন্ট সফল হলে SSLCommerz থেকে পাওয়া `val_id`। এই ID দিয়ে সার্ভার SSLCommerz Order Validation API কল করে পেমেন্ট সত্যতা যাচাই করে। |
| `sessionKey` | `string \| undefined` | No | SSLCommerz Session API থেকে পাওয়া `sessionkey`। |
| `status` | `"INITIATED" \| "PAID" \| "FAILED" \| "CANCELLED" \| "REFUNDED"` | Yes (Default: `"INITIATED"`) | পেমেন্টের বর্তমান অবস্থা। |
| `amount` | `number` | Yes | সার্ভারের হিসাব করা `Booking.fareBreakdown.totalFare` (কখনোই ক্লায়েন্ট থেকে নেওয়া হয় না)। |
| `currency` | `"BDT"` | Yes (Default: `"BDT"`) | লেনদেনের মুদ্রা। |
| `bankTransactionId` | `string \| undefined` | No | SSLCommerz থেকে পাওয়া `bank_tran_id` (ভবিষ্যতে অটো-রিফান্ড API কল করার জন্য প্রয়োজনীয়)। |
| `cardType` | `string \| undefined` | No | যাত্রী কোন মাধ্যমে টাকা দিয়েছেন (যেমন `"BKASH-BKash"`, `"NAGAD-Nagad"`, `"VISA-BRAC"`)। |
| `paidAt` | `Date \| undefined` | No | SSLCommerz Validation API-তে পেমেন্ট `PAID` হিসেবে নিশ্চিত হওয়ার সময়। |
| `createdAt` | `Date` | Yes (Auto) | পেমেন্ট শুরু (`INITIATED`) করার সময়। |
| `updatedAt` | `Date` | Yes (Auto) | সর্বশেষ আপডেটের সময়। |

**Relationships & Indexes (`Payments`):**
- **Unique Index:** `{ providerTransactionId: 1 }` (`unique: true`) — প্রতিটি `tran_id` অবশ্যই স্বতন্ত্র হবে।
- **Sparse Unique Index:** `{ providerValidationId: 1 }` (`unique: true`, `sparse: true`) — একই SSLCommerz `val_id` ব্যবহার করে ডুপ্লিকেট বা replay attack আটকানোর জন্য।
- **Query Index:** `{ bookingId: 1, createdAt: -1 }` — নির্দিষ্ট বুকিংয়ের পেমেন্ট স্ট্যাটাস ও ইতিহাস দেখার জন্য।
- **User History Index:** `{ userId: 1, createdAt: -1 }` — নির্দিষ্ট যাত্রীর পেমেন্ট তালিকা দেখার জন্য।

---

## 2. System Architecture & Folder Structure (সিস্টেম আর্কিটেকচার ও ফোল্ডার কাঠামো)

পুরো প্রজেক্টটি Monorepo-স্টাইলে দুটি স্বতন্ত্র অংশে বিভক্ত থাকবে: `/server` (Backend API) এবং `/client` (Frontend Web App)।

```text
railway-tickets/
├── docs/
│   ├── RULES.md
│   ├── SCHEMA_AND_API.md
│   ├── ROADMAP.md
│   └── STEP_PROMPTS.md
│
├── server/                                # Express + TypeScript + Mongoose + Zod + Better Auth (Modular /api/v1)
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example                       # Includes PORT, MONGO_URI, CLIENT_URL, BETTER_AUTH_*, SSLCOMMERZ_*
│   └── src/
│       ├── config/
│       │   ├── env.ts                     # Zod-validated environment variables
│       │   ├── db.ts                      # MongoDB connection & replica-set/transaction helper
│       │   └── auth.ts                    # Better Auth configuration (MongoDB adapter + role plugin)
│       ├── middleware/
│       │   ├── auth.middleware.ts         # requireAuth & requireRole("PASSENGER" | "ADMIN")
│       │   ├── validate.middleware.ts     # Generic Zod request body/query/params validator
│       │   └── error.middleware.ts        # Global error handler (400, 401, 403, 404, 409, 500)
│       ├── utils/
│       │   ├── segment-overlap.ts         # Pure domain helper: hasSegmentOverlap(existing, req)
│       │   ├── fare-calculator.ts         # Server-side dynamic fare calculation only
│       │   ├── pnr-generator.ts           # Cryptographically random unique PNR & QR token signer
│       │   └── api-error.ts               # Custom AppError / ConflictError classes
│       ├── routes/
│       │   └── index.ts                   # Central /api/v1 router combining all feature modules
│       ├── modules/
│       │   ├── train/
│       │   │   ├── train.model.ts         # Trains Mongoose model + ITrain types
│       │   │   ├── train.validator.ts     # Zod schemas for search & seat map queries
│       │   │   ├── train.service.ts       # Search matching schedules + live segment seat availability
│       │   │   ├── train.controller.ts
│       │   │   └── train.route.ts         # /api/v1/trains/*
│       │   ├── availability/
│       │   │   ├── availability.service.ts
│       │   │   ├── availability.controller.ts
│       │   │   └── availability.route.ts  # /api/v1/availability/*
│       │   ├── booking/
│       │   │   ├── booking.model.ts       # Bookings model (TTL index on lockExpiresAt + overlap indexes)
│       │   │   ├── booking.validator.ts   # Zod schemas for lock, confirm, cancel
│       │   │   ├── booking.service.ts     # Atomic MongoDB transactions (lock, confirm, cancel, list)
│       │   │   ├── booking.controller.ts
│       │   │   └── booking.route.ts       # /api/v1/bookings/*
│       │   ├── payment/
│       │   │   ├── payment.model.ts       # Payments model (SSLCommerz fields & indexes)
│       │   │   ├── sslcommerz.client.ts   # SSLCommerz Session Initiate & Order Validation API client
│       │   │   ├── payment.validator.ts   # Zod schemas for initiate & IPN/callback payloads
│       │   │   ├── payment.service.ts     # Payment init, server-to-server validation & booking confirm
│       │   │   ├── payment.controller.ts
│       │   │   └── payment.routes.ts      # /api/v1/payments/*
│       │   └── admin/
│       │       ├── station.model.ts       # Stations Mongoose model
│       │       ├── schedule.model.ts      # Schedules Mongoose model
│       │       ├── admin.validator.ts     # Zod schemas for Stations, Trains, Coaches, Schedules
│       │       ├── admin.service.ts
│       │       ├── admin.controller.ts
│       │       └── admin.routes.ts        # /api/v1/admin/* (Protected by requireRole("ADMIN"))
│       ├── scripts/
│       │   └── seed.ts                    # Idempotent seed data (Dhaka -> Bhairab -> Sylhet)
│       ├── app.ts                         # Express app setup, CORS, express.json(), Better Auth, /api/v1
│       └── server.ts                      # HTTP server bootstrap & graceful shutdown
│
└── client/                                # Next.js App Router + TypeScript + Tailwind CSS
    ├── package.json
    ├── tsconfig.json
    ├── next.config.ts
    ├── .env.local.example
    └── src/
        ├── app/
        │   ├── layout.tsx                 # Root layout, Navbar, Auth provider
        │   ├── page.tsx                   # Home page with Train Search widget
        │   ├── (auth)/
        │   │   ├── login/page.tsx
        │   │   └── register/page.tsx
        │   ├── search/page.tsx            # Search results (trains, classes, available seat counts)
        │   ├── trains/[scheduleId]/
        │   │   └── seats/page.tsx         # Live segment-aware Seat Map & Coach selector
        │   ├── checkout/[bookingId]/
        │   │   └── page.tsx               # 5-minute countdown timer & payment confirmation
        │   ├── my-tickets/page.tsx        # Booking history, QR E-Ticket modal, Cancel button
        │   └── admin/
        │       ├── layout.tsx             # Admin guard & sidebar
        │       ├── stations/page.tsx      # Manage Stations
        │       ├── trains/page.tsx        # Manage Trains & Coaches
        │       └── schedules/page.tsx     # Manage Daily Schedules
        ├── components/
        │   ├── ui/                        # Reusable Tailwind UI primitives (Button, Card, Badge, Modal)
        │   ├── search/                    # SearchForm, TrainResultCard
        │   ├── seat-map/                  # CoachTabs, SeatGrid, SeatLegend (AVAILABLE/LOCKED/BOOKED)
        │   ├── checkout/                  # CountdownTimer, FareSummary
        │   └── tickets/                   # ETicketCard, QRCodeView, CancelDialog
        ├── lib/
        │   ├── auth-client.ts             # Better Auth React client
        │   ├── api-client.ts              # Typed fetch wrapper with credentials & error normalization
        │   └── utils.ts                   # Date/currency formatters
        └── types/
            └── api.ts                     # Shared TypeScript interfaces matching API Contract
```

---

## 3. REST API Contract (এপিআই কন্ট্র্যাক্ট)

সমস্ত API রেসপন্সে একটি সামঞ্জস্যপূর্ণ JSON কাঠামো অনুসরণ করা হবে:
- **Success:** `{ "success": true, "data": ... }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`

---

### 3.1 Authentication Endpoints (Better Auth)

Better Auth লাইব্রেরি `/api/auth/*` রুটে সেশন-ভিত্তিক (HTTP-only cookie) অথেনটিকেশন পরিচালনা করবে।

#### 1) Register Passenger
- **Method:** `POST`
- **Path:** `/api/auth/sign-up/email`
- **Auth Role:** `Public`
- **Request JSON:**
  ```json
  {
    "name": "Tariqul Islam",
    "email": "tariqul@example.com",
    "password": "StrongPassword123!",
    "phone": "+8801711000000"
  }
  ```
- **Success Response (`200 OK` / `201 Created`):**
  ```json
  {
    "token": "session_token_string",
    "user": {
      "id": "674a1f90c2b4e10012ab3401",
      "name": "Tariqul Islam",
      "email": "tariqul@example.com",
      "phone": "+8801711000000",
      "role": "PASSENGER",
      "emailVerified": false
    }
  }
  ```
- **Error Response (`400 Bad Request` / `409 Conflict`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "EMAIL_ALREADY_EXISTS",
      "message": "An account with this email already exists."
    }
  }
  ```

#### 2) Login (Passenger / Admin)
- **Method:** `POST`
- **Path:** `/api/auth/sign-in/email`
- **Auth Role:** `Public`
- **Request JSON:**
  ```json
  {
    "email": "tariqul@example.com",
    "password": "StrongPassword123!"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "token": "session_token_string",
    "user": {
      "id": "674a1f90c2b4e10012ab3401",
      "name": "Tariqul Islam",
      "email": "tariqul@example.com",
      "role": "PASSENGER"
    }
  }
  ```
- **Error Response (`401 Unauthorized`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "INVALID_CREDENTIALS",
      "message": "Invalid email or password."
    }
  }
  ```

#### 3) Get Current Session & Logout
- **Get Session:** `GET /api/auth/get-session` (`Authenticated`) -> বর্তমান লগইন করা ইউজার ও তার `role` রিটার্ন করে।
- **Logout:** `POST /api/auth/sign-out` (`Authenticated`) -> সেশন কুকি ইনভ্যালিড করে দেয়।

---

### 3.2 Train Search & Live Seat Map Endpoints

#### 1) Search Available Trains by Segment
যাত্রার তারিখ ও স্টেশন অনুযায়ী ট্রেন, সেগমেন্টের ভাড়া এবং প্রতিটি `ClassType`-এ ঠিক কতটি সিট খালি আছে তা দেখায়।

- **Method:** `GET`
- **Path:** `/api/v1/trains/search?fromStationId=674a...01&toStationId=674a...03&journeyDate=2026-12-01`
- **Auth Role:** `Public`
- **Request JSON:** *(Query Parameters only — no body)*
  - `fromStationId`: `string` (Required, valid ObjectId)
  - `toStationId`: `string` (Required, valid ObjectId, must differ from `fromStationId`)
  - `journeyDate`: `string` (Required, `"YYYY-MM-DD"`)
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "journeyDate": "2026-12-01",
      "fromStation": { "id": "674a10000000000000000001", "name": "Dhaka", "code": "DAC" },
      "toStation": { "id": "674a10000000000000000003", "name": "Sylhet", "code": "SYL" },
      "results": [
        {
          "scheduleId": "674b20000000000000000010",
          "trainId": "674b10000000000000000001",
          "trainNumber": "709",
          "trainName": "Parabat Express",
          "status": "ACTIVE",
          "fromOrder": 1,
          "toOrder": 3,
          "departureTime": "2026-12-01T00:30:00.000Z",
          "arrivalTime": "2026-12-01T07:00:00.000Z",
          "distanceKm": 318,
          "classes": [
            {
              "classType": "SHOVON_CHAIR",
              "farePerSeat": 375,
              "availableSeats": 42,
              "totalSeats": 60
            },
            {
              "classType": "SNIGDHA",
              "farePerSeat": 719,
              "availableSeats": 18,
              "totalSeats": 40
            },
            {
              "classType": "AC_B",
              "farePerSeat": 1288,
              "availableSeats": 0,
              "totalSeats": 24
            }
          ]
        }
      ]
    }
  }
  ```
- **Error Response (`400 Bad Request`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "INVALID_SEARCH_QUERY",
      "message": "fromStationId and toStationId cannot be the same station."
    }
  }
  ```

#### 2) Get Live Segment Seat Map
নির্দিষ্ট `Schedule` ও সেগমেন্টের জন্য প্রতিটি `Coach` ও তার সিটগুলোর রিয়েল-টাইম স্ট্যাটাস (`AVAILABLE`, `LOCKED`, `BOOKED`) রিটার্ন করে।

- **Method:** `GET`
- **Path:** `/api/v1/trains/:scheduleId/seats?fromStationId=674a...01&toStationId=674a...03`
- **Auth Role:** `Public`
- **Request JSON:** *(Query Parameters only)*
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "scheduleId": "674b20000000000000000010",
      "fromOrder": 1,
      "toOrder": 3,
      "coaches": [
        {
          "coachName": "KA",
          "classType": "SHOVON_CHAIR",
          "farePerSeat": 375,
          "seats": [
            { "seatNumber": "KA-1", "row": 1, "col": 1, "seatType": "WINDOW", "status": "AVAILABLE" },
            { "seatNumber": "KA-2", "row": 1, "col": 2, "seatType": "AISLE", "status": "LOCKED" },
            { "seatNumber": "KA-3", "row": 1, "col": 3, "seatType": "AISLE", "status": "BOOKED" }
          ]
        }
      ]
    }
  }
  ```
- **Error Response (`404 Not Found`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "SCHEDULE_NOT_FOUND",
      "message": "The requested train schedule does not exist or is inactive."
    }
  }
  ```

---

### 3.3 Booking & Checkout Endpoints (`PASSENGER`)

#### 1) Lock Seats for 5 Minutes
সিট সিলেক্ট করে চেকআউট শুরু করার সময় ৫ মিনিটের জন্য `SeatLock` তৈরি করে। এই endpoint-এ অবশ্যই database transaction ও atomic overlap check চলবে।

- **Method:** `POST`
- **Path:** `/api/v1/bookings/lock`
- **Auth Role:** `PASSENGER` (Authenticated)
- **Request JSON:** *(লক্ষ্য করুন: ক্লায়েন্ট কখনোই কোনো `fare` বা `price` পাঠাবে না)*
  ```json
  {
    "scheduleId": "674b20000000000000000010",
    "fromStationId": "674a10000000000000000001",
    "toStationId": "674a10000000000000000003",
    "coachName": "KA",
    "seatNumbers": ["KA-1", "KA-4"]
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "bookingId": "674c90000000000000000501",
      "status": "LOCKED",
      "lockExpiresAt": "2026-12-01T00:15:00.000Z",
      "expiresInSeconds": 300,
      "scheduleId": "674b20000000000000000010",
      "coachName": "KA",
      "classType": "SHOVON_CHAIR",
      "seatNumbers": ["KA-1", "KA-4"],
      "fareBreakdown": {
        "baseFarePerSeat": 375,
        "serviceCharge": 40,
        "vat": 0,
        "totalFare": 790
      }
    }
  }
  ```
- **Error Response (`409 Conflict` — Seat Already Locked or Booked):**
  ```json
  {
    "success": false,
    "error": {
      "code": "SEAT_CONFLICT",
      "message": "One or more selected seats are already locked or booked for this segment.",
      "details": {
        "conflictingSeats": ["KA-1"]
      }
    }
  }
  ```
- **Other Error (`400 Bad Request` — Max 4 Seats Exceeded):**
  ```json
  {
    "success": false,
    "error": {
      "code": "SEAT_LIMIT_EXCEEDED",
      "message": "A passenger can lock or book a maximum of 4 seats per schedule."
    }
  }
  ```

#### 2) Confirm Booking (After Payment)
৫ মিনিটের লক মেয়াদ শেষ হওয়ার আগে পেমেন্ট ভেরিফাই করে `Booking`-কে `CONFIRMED` করে এবং `PNR` ও `qrToken` তৈরি করে।

- **Method:** `POST`
- **Path:** `/api/v1/bookings/confirm`
- **Auth Role:** `PASSENGER` (Authenticated — must own the lock)
- **Request JSON:**
  ```json
  {
    "bookingId": "674c90000000000000000501",
    "paymentRef": "PAY_TXN_99887766"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "bookingId": "674c90000000000000000501",
      "pnr": "RS8K4M92PL",
      "status": "CONFIRMED",
      "trainName": "Parabat Express",
      "trainNumber": "709",
      "journeyDate": "2026-12-01",
      "fromStation": "Dhaka",
      "toStation": "Sylhet",
      "coachName": "KA",
      "classType": "SHOVON_CHAIR",
      "seatNumbers": ["KA-1", "KA-4"],
      "fareBreakdown": {
        "baseFarePerSeat": 375,
        "serviceCharge": 40,
        "vat": 0,
        "totalFare": 790
      },
      "qrToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
  }
  ```
- **Error Response (`409 Conflict` / `410 Gone` — Lock Expired or Invalid):**
  ```json
  {
    "success": false,
    "error": {
      "code": "LOCK_EXPIRED",
      "message": "Your 5-minute seat lock has expired. Please select seats again."
    }
  }
  ```

#### 3) Get My Tickets
লগইন করা `PASSENGER`-এর নিজের সকল `CONFIRMED` ও `CANCELLED` টিকিটের তালিকা রিটার্ন করে।

- **Method:** `GET`
- **Path:** `/api/v1/bookings/my-tickets`
- **Auth Role:** `PASSENGER` (Authenticated)
- **Request JSON:** *(None)*
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "tickets": [
        {
          "bookingId": "674c90000000000000000501",
          "pnr": "RS8K4M92PL",
          "status": "CONFIRMED",
          "trainName": "Parabat Express",
          "trainNumber": "709",
          "journeyDate": "2026-12-01",
          "departureAt": "2026-12-01T00:30:00.000Z",
          "fromStation": { "name": "Dhaka", "code": "DAC" },
          "toStation": { "name": "Sylhet", "code": "SYL" },
          "coachName": "KA",
          "classType": "SHOVON_CHAIR",
          "seatNumbers": ["KA-1", "KA-4"],
          "totalFare": 790,
          "qrToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
          "createdAt": "2026-12-01T00:12:10.000Z"
        }
      ]
    }
  }
  ```
- **Error Response (`401 Unauthorized`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "UNAUTHORIZED",
      "message": "Authentication required to view tickets."
    }
  }
  ```

#### 4) Cancel Ticket by PNR
যাত্রার সময়ের আগে নিজের `CONFIRMED` টিকিট বাতিল করে এবং সিটগুলো পুনরায় `AVAILABLE` করে।

- **Method:** `POST`
- **Path:** `/api/v1/bookings/:pnr/cancel`
- **Auth Role:** `PASSENGER` (Authenticated — must own the ticket)
- **Request JSON:** `{}` *(No body required)*
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "pnr": "RS8K4M92PL",
      "status": "CANCELLED",
      "cancelledAt": "2026-11-30T14:00:00.000Z",
      "refundAmount": 711
    }
  }
  ```
- **Error Response (`409 Conflict`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "CANCELLATION_NOT_ALLOWED",
      "message": "Cannot cancel a ticket after train departure or an already cancelled booking."
    }
  }
  ```

---

### 3.4 Payment Endpoints — SSLCommerz (`/api/v1/payments/*`)

#### 1) Initiate SSLCommerz Payment Session
যাত্রীর `LOCKED` বুকিংয়ের জন্য সার্ভার থেকেই `totalFare` নিয়ে **SSLCommerz** সেশন তৈরি করে, `Payments` কালেকশনে `status: "INITIATED"` ডকুমেন্ট সেভ করে এবং চেকআউটে পাঠানোর জন্য `gatewayUrl` রিটার্ন করে।

- **Method:** `POST`
- **Path:** `/api/v1/payments/initiate`
- **Auth Role:** `PASSENGER` (Authenticated — must own the locked booking)
- **Request JSON:** *(ক্লায়েন্ট কখনোই `amount` পাঠাবে না—সার্ভার `Booking.fareBreakdown.totalFare` থেকে নেবে)*
  ```json
  {
    "bookingId": "674c90000000000000000501"
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "paymentId": "674d10000000000000000801",
      "bookingId": "674c90000000000000000501",
      "provider": "SSLCOMMERZ",
      "providerTransactionId": "RS_TXN_1733069000_A1B2",
      "amount": 790,
      "currency": "BDT",
      "status": "INITIATED",
      "gatewayUrl": "https://sandbox.sslcommerz.com/EasyCheckOut/testcde..."
    }
  }
  ```
- **Error Response (`409 Conflict` — Lock Expired or Already Paid):**
  ```json
  {
    "success": false,
    "error": {
      "code": "LOCK_EXPIRED",
      "message": "Seat lock has expired or booking is not in LOCKED state."
    }
  }
  ```

#### 2) SSLCommerz IPN / Validation Callback
SSLCommerz পেমেন্ট সম্পন্ন হওয়ার পর সার্ভার-টু-সার্ভার IPN (`tran_id`, `val_id`) পাঠালে আমাদের সার্ভার SSLCommerz Validation API-তে কল করে পেমেন্ট নিশ্চিত করে এবং একটি **MongoDB Transaction**-এর ভেতরে `Payments` (`PAID`) ও `Bookings` (`CONFIRMED` + `PNR` + `qrToken`) আপডেট করে।

- **Method:** `POST`
- **Path:** `/api/v1/payments/sslcommerz/ipn`
- **Auth Role:** `Public` *(Verified strictly server-to-server via SSLCommerz Validation API using `val_id` + `amount` + `currency` check)*
- **Request Form/JSON (From SSLCommerz):**
  ```json
  {
    "tran_id": "RS_TXN_1733069000_A1B2",
    "val_id": "2412012154120abc123def",
    "amount": "790.00",
    "currency": "BDT",
    "status": "VALID",
    "bank_tran_id": "241201215412998877",
    "card_type": "BKASH-BKash"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "providerTransactionId": "RS_TXN_1733069000_A1B2",
      "providerValidationId": "2412012154120abc123def",
      "paymentStatus": "PAID",
      "bookingStatus": "CONFIRMED",
      "pnr": "RS8K4M92PL"
    }
  }
  ```
- **Error Response (`409 Conflict` — Amount Mismatch / Expired Lock):**
  ```json
  {
    "success": false,
    "error": {
      "code": "PAYMENT_VALIDATION_FAILED",
      "message": "Gateway amount mismatch or lock expired before payment confirmation."
    }
  }
  ```

*(নোট: ব্রাউজার রিডাইরেক্ট হ্যান্ডেল করার জন্য পাশাপাশি `POST /api/v1/payments/sslcommerz/success`, `POST /api/v1/payments/sslcommerz/fail`, এবং `POST /api/v1/payments/sslcommerz/cancel` এন্ডপয়েন্ট থাকবে, যা ইউজারকে ফ্রন্টএন্ডের `/checkout/[bookingId]` বা `/my-tickets` পেজে রিডাইরেক্ট করবে।)*

#### 3) List Payments (Own History or Admin Audit)
- **Method:** `GET`
- **Path:** `/api/v1/payments`
- **Auth Role:** `PASSENGER` (শুধু নিজের পেমেন্ট দেখতে পাবেন) বা `ADMIN` (সব পেমেন্ট দেখতে পাবেন)
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "payments": [
        {
          "_id": "674d10000000000000000801",
          "bookingId": "674c90000000000000000501",
          "provider": "SSLCOMMERZ",
          "providerTransactionId": "RS_TXN_1733069000_A1B2",
          "providerValidationId": "2412012154120abc123def",
          "status": "PAID",
          "amount": 790,
          "currency": "BDT",
          "paidAt": "2026-12-01T15:55:00.000Z"
        }
      ]
    }
  }
  ```

---

### 3.5 Operator Endpoints (`/api/v1/operator/*`)

এই সেকশনের endpoint-গুলো শুধুমাত্র `role === "OPERATOR"` (অথবা `"ADMIN"`) ইউজারদের জন্য উন্মুক্ত। `PASSENGER` রোল নিয়ে কল করলে `403 Forbidden` রিটার্ন করবে।

#### 1) Verify QR E-Ticket / PNR
- **Method:** `POST`
- **Path:** `/api/v1/operator/tickets/verify`
- **Auth Role:** `OPERATOR` | `ADMIN`
- **Request JSON:**
  ```json
  {
    "pnr": "RS8K4M92PL"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "valid": true,
      "pnr": "RS8K4M92PL",
      "status": "CONFIRMED",
      "passengerName": "Tariqul Islam",
      "trainNumber": "709",
      "trainName": "Parabat Express",
      "journeyDate": "2026-12-01",
      "fromStation": "Dhaka",
      "toStation": "Sylhet",
      "coachName": "KA",
      "seatNumbers": ["KA-1", "KA-4"]
    }
  }
  ```

#### 2) Get Schedule Passenger Manifest
- **Method:** `GET`
- **Path:** `/api/v1/operator/schedules/:scheduleId/manifest`
- **Auth Role:** `OPERATOR` | `ADMIN`

#### 3) Update Daily Schedule Status (Operations)
- **Method:** `PATCH`
- **Path:** `/api/v1/operator/schedules/:scheduleId/status`
- **Auth Role:** `OPERATOR` | `ADMIN`

---

### 3.6 Admin Endpoints (`/api/v1/admin/*`)

এই সেকশনের সব endpoint শুধুমাত্র `role === "ADMIN"` ইউজারদের জন্য উন্মুক্ত। `PASSENGER` রোল নিয়ে কল করলে `403 Forbidden` রিটার্ন করবে।

#### 1) Create Station
- **Method:** `POST`
- **Path:** `/api/v1/admin/stations`
- **Auth Role:** `ADMIN`
- **Request JSON:**
  ```json
  {
    "name": "Bhairab",
    "code": "BHB",
    "city": "Kishoreganj",
    "distanceFromOrigin": 85
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "674a10000000000000000002",
      "name": "Bhairab",
      "code": "BHB",
      "city": "Kishoreganj",
      "distanceFromOrigin": 85,
      "isActive": true
    }
  }
  ```
- **Error Response (`409 Conflict`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "DUPLICATE_STATION_CODE",
      "message": "Station with code 'BHB' already exists."
    }
  }
  ```

*(অতিরিক্ত স্টেশন endpoint: `GET /api/v1/admin/stations`, `PATCH /api/v1/admin/stations/:stationId` — একই format অনুসরণ করবে।)*

#### 2) Create Train (with Route Stops & Coaches)
- **Method:** `POST`
- **Path:** `/api/v1/admin/trains`
- **Auth Role:** `ADMIN`
- **Request JSON:**
  ```json
  {
    "trainNumber": "709",
    "name": "Parabat Express",
    "routeStops": [
      {
        "stationId": "674a10000000000000000001",
        "stopOrder": 1,
        "arrivalTimeOffsetMins": null,
        "departureTimeOffsetMins": 0,
        "distanceFromOrigin": 0
      },
      {
        "stationId": "674a10000000000000000002",
        "stopOrder": 2,
        "arrivalTimeOffsetMins": 90,
        "departureTimeOffsetMins": 95,
        "distanceFromOrigin": 85
      },
      {
        "stationId": "674a10000000000000000003",
        "stopOrder": 3,
        "arrivalTimeOffsetMins": 390,
        "departureTimeOffsetMins": null,
        "distanceFromOrigin": 318
      }
    ],
    "coaches": [
      {
        "coachName": "KA",
        "classType": "SHOVON_CHAIR",
        "totalSeats": 4,
        "seats": [
          { "seatNumber": "KA-1", "row": 1, "col": 1, "seatType": "WINDOW" },
          { "seatNumber": "KA-2", "row": 1, "col": 2, "seatType": "AISLE" },
          { "seatNumber": "KA-3", "row": 1, "col": 3, "seatType": "AISLE" },
          { "seatNumber": "KA-4", "row": 1, "col": 4, "seatType": "WINDOW" }
        ]
      }
    ],
    "fareConfig": {
      "SHOVON_CHAIR": { "ratePerKm": 1.18, "minimumFare": 50 },
      "SNIGDHA": { "ratePerKm": 2.26, "minimumFare": 100 },
      "AC_B": { "ratePerKm": 4.05, "minimumFare": 200 }
    }
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "674b10000000000000000001",
      "trainNumber": "709",
      "name": "Parabat Express",
      "isActive": true
    }
  }
  ```
- **Error Response (`409 Conflict`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "DUPLICATE_TRAIN_NUMBER",
      "message": "Train number '709' already exists."
    }
  }
  ```

*(অতিরিক্ত ট্রেন ও কোচ endpoint: `GET /api/v1/admin/trains`, `PUT /api/v1/admin/trains/:trainId/coaches` — ট্রেনের বগি যোগ বা আপডেট করার জন্য।)*

#### 3) Create Daily Schedule
- **Method:** `POST`
- **Path:** `/api/v1/admin/schedules`
- **Auth Role:** `ADMIN`
- **Request JSON:**
  ```json
  {
    "trainId": "674b10000000000000000001",
    "journeyDate": "2026-12-01",
    "departureAt": "2026-12-01T00:30:00.000Z"
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "674b20000000000000000010",
      "trainId": "674b10000000000000000001",
      "journeyDate": "2026-12-01",
      "departureAt": "2026-12-01T00:30:00.000Z",
      "status": "ACTIVE"
    }
  }
  ```
- **Error Response (`409 Conflict`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "DUPLICATE_SCHEDULE",
      "message": "A schedule for this train on 2026-12-01 already exists."
    }
  }
  ```

#### 4) Update Schedule Status
- **Method:** `PATCH`
- **Path:** `/api/v1/admin/schedules/:scheduleId/status`
- **Auth Role:** `ADMIN`
- **Request JSON:**
  ```json
  {
    "status": "DELAYED"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "674b20000000000000000010",
      "status": "DELAYED"
    }
  }
  ```
- **Error Response (`403 Forbidden` — When called by non-ADMIN):**
  ```json
  {
    "success": false,
    "error": {
      "code": "FORBIDDEN",
      "message": "Admin privileges are required to perform this action."
    }
  }
  ```
