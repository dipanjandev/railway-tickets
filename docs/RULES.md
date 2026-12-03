# RailSheba — Domain Rules & System Architecture Specification

> **System Name:** RailSheba (Railway Ticket Booking System)  
> **Document Role:** Source of Truth for Domain Modeling, Business Logic, Security & Concurrency Rules

---

## 1. Ubiquitous Language (শব্দকোষ)

এই সিস্টেমের সমস্ত কোড, ডেটাবেস স্কিমা এবং API ডিজাইনে নিচের নির্দিষ্ট নাম ও টার্মগুলো (Domain Terms) ব্যবহার করা হবে:

| Term / Entity | Explanation (সহজ বাংলা ব্যাখ্যা) |
| :--- | :--- |
| `Station` | রেলওয়ের যেকোনো নির্দিষ্ট স্টেশন (যেমন: `Dhaka`, `Bhairab`, `Sylhet`)। প্রতিটি `Station`-এর একটি unique `code` বা ID এবং দূরত্ব হিসাবের জন্য অবস্থানগত তথ্য (যেমন `distanceFromOrigin` বা `km`) থাকে। |
| `StopOrder` | একটি নির্দিষ্ট `Train` রুটে কোন `Station`-এর পর কোন `Station` আসবে, তার ক্রমিক নম্বর (sequence integer, যেমন `1, 2, 3...`)। Segment-ভিত্তিক সিট হিসাব করার জন্য `StopOrder` সবচেয়ে গুরুত্বপূর্ণ। যেমন: `Dhaka (1) -> Bhairab (2) -> Sylhet (3)`। |
| `Train` | একটি নির্দিষ্ট রেলগাড়ি বা সার্ভিস (যেমন: Parabat Express), যার নিজস্ব নাম, unique train number এবং নির্ধারিত রুট (`Station` ও `StopOrder`-এর তালিকা) থাকে। |
| `Coach` | একটি `Train`-এর ভেতরের নির্দিষ্ট বগি (যেমন: `KA`, `KHA`, `GA`)। প্রতিটি `Coach`-এর একটি নির্দিষ্ট `ClassType` এবং নির্দিষ্ট সংখ্যক `Seat` থাকে। |
| `ClassType` | বগির আসনের শ্রেণি বা ধরন। সিস্টেমে ৩টি fixed enum থাকবে:<br>• `SHOVON_CHAIR`: সাধারণ চেয়ার কোচ (non-AC)।<br>• `SNIGDHA`: এসি চেয়ার কোচ (AC Chair)।<br>• `AC_B`: এসি বার্থ বা স্লিপার কোচ (AC Berth)। |
| `Schedule` | নির্দিষ্ট কোনো তারিখ ও সময়ে একটি `Train`-এর যাত্রার সূচি (trip instance)। যেমন: `2026-12-01` তারিখে সকাল ৬:৩০ মিনিটে ছাড়া `Parabat Express`। একটি `Train`-এর প্রতিদিন আলাদা আলাদা `Schedule` তৈরি হয়। |
| `SeatLock` | কোনো যাত্রী সিট সিলেক্ট করলে পেমেন্ট সম্পন্ন করার আগ পর্যন্ত সাময়িকভাবে (`5 minutes`) সিটটি ধরে রাখার ব্যবস্থা। এটি নিশ্চিত করে যেন চেকআউট করার সময় অন্য কেউ একই সিট বুক করতে না পারে। |
| `Booking` | পেমেন্ট সফলভাবে সম্পন্ন হওয়ার পর তৈরি হওয়া চূড়ান্ত টিকিট অর্ডার। একটি `Booking`-এ একজন `PASSENGER`, একটি `Schedule`, যাত্রার শুরু ও শেষের `Station` (`fromOrder`, `toOrder`), মোট ভাড়া এবং সর্বোচ্চ ৪টি `Seat` থাকতে পারে। |
| `Payment` | কোনো `Booking`-এর বিপরীতে পেমেন্ট গেটওয়ে (**SSLCommerz**) লেনদেনের রেকর্ড। এতে `provider`, `providerTransactionId`, `providerValidationId`, `status` এবং সার্ভার-নির্ধারিত `amount` সংরক্ষিত থাকে। |
| `PNR` | **Passenger Name Record** — প্রতিটি সফল `Booking`-এর জন্য তৈরি হওয়া একটি unique alphanumeric reference code। এই `PNR` দিয়েই ই-টিকিট ভেরিফাই, ডাউনলোড এবং টিকিট ক্যানসেল (`CANCELLED`) করা হয়। |

---

## 2. Core Domain Rules (মূল ব্যবসায়িক নিয়ম)

### 2.1 Segment Availability Rule (সেগমেন্ট-ভিত্তিক সিট প্রাপ্যতা)

RailSheba সিস্টেমে কোনো সিট পুরো যাত্রার জন্য একবারে ব্লক হয় না; বরং যাত্রী যে স্টেশন থেকে যে স্টেশন পর্যন্ত যাচ্ছেন, শুধুমাত্র সেই **Segment**-এর জন্য সিটটি বুক বা লক হয়।

#### উদাহরণ: `Dhaka -> Bhairab -> Sylhet`
ধরা যাক একটি `Train`-এর রুট হলো:
- `Dhaka` (`StopOrder = 1`)
- `Bhairab` (`StopOrder = 2`)
- `Sylhet` (`StopOrder = 3`)

এখন:
1. **যাত্রী A** একটি সিট (`Seat S1`) বুক করলেন **`Dhaka -> Bhairab`** এর জন্য (`existing.fromOrder = 1`, `existing.toOrder = 2`)।
2. এরপর **যাত্রী B** একই সিট (`Seat S1`) খুঁজছেন **`Bhairab -> Sylhet`** এর জন্য (`req.fromOrder = 2`, `req.toOrder = 3`)।
3. যেহেতু যাত্রী A `Bhairab` (`2`) স্টেশনে নেমে যাবেন এবং যাত্রী B `Bhairab` (`2`) থেকেই উঠবেন, তাই তাদের যাত্রাপথের মধ্যে কোনো ওভারল্যাপ (সংঘর্ষ) নেই। ফলে `Seat S1` যাত্রী B-এর জন্য **`AVAILABLE`** দেখাবে!
4. কিন্তু যদি **যাত্রী C** একই সিট **`Dhaka -> Sylhet`** (`req.fromOrder = 1`, `req.toOrder = 3`) এর জন্য খুঁজেন, তবে `Dhaka -> Bhairab` অংশটুকু ওভারল্যাপ হওয়ায় সিটটি **`UNAVAILABLE` / `BOOKED`** দেখাবে।

#### Segment Overlap Formula (ওভারল্যাপ যাচাইয়ের সূত্র)
একটি সিটের বিদ্যমান কোনো সক্রিয় `Booking` বা `SeatLock` (`existing`) যদি যাত্রীর নতুন অনুরোধকৃত রুটের (`req`) সাথে নিচের শর্তটি পূরণ করে, তবে বুঝতে হবে সিটটি ওই রুটে খালি নেই (overlap হয়েছে):

```text
existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder
```

উপরের উদাহরণে সূত্রের যাচাই:
- **Case 1 (`Dhaka -> Bhairab` existing `[1, 2]` vs `Bhairab -> Sylhet` req `[2, 3]`):**  
  `1 < 3` (`true`) `&&` `2 > 2` (`false`) -> ফলাফল **`false` (No Overlap)** -> সিটটি **`AVAILABLE`**।
- **Case 2 (`Dhaka -> Bhairab` existing `[1, 2]` vs `Dhaka -> Sylhet` req `[1, 3]`):**  
  `1 < 3` (`true`) `&&` `2 > 1` (`true`) -> ফলাফল **`true` (Overlap Detected)** -> সিটটি **বুক করা যাবে না**।

---

### 2.2 Seat Locking Lifecycle (সিট লকিং জীবনচক্র)

একটি নির্দিষ্ট `Schedule` এবং অনুরোধকৃত সেগমেন্ট (`fromOrder` -> `toOrder`)-এর জন্য প্রতিটি সিটের অবস্থা নিচের Lifecycle মেনে চলে:

```text
[AVAILABLE] ──(User selects seat)──> [LOCKED (expires in 5 minutes)]
     ▲                                      │              │
     │                                      │              ▼
     └──(5-min timeout / user cancels)──────┘     (Payment succeeds)
                                                           │
                                                           ▼
                                                     [CONFIRMED]
```

1. **`AVAILABLE` -> `LOCKED`:**  
   যাত্রী যখন live seat map থেকে কোনো `AVAILABLE` সিট সিলেক্ট করে checkout শুরু করেন, তখন সিস্টেম ওই সিট ও সেগমেন্টের জন্য একটি `SeatLock` তৈরি করে এবং সেটির status হয় `LOCKED`। এই লকের মেয়াদ থাকে ঠিক **5 minutes** (`expiresAt = now + 5 minutes`)।
2. **`LOCKED` -> `CONFIRMED`:**  
   নির্ধারিত 5 মিনিটের মধ্যে যাত্রী সফলভাবে পেমেন্ট সম্পন্ন করলে, সিস্টেম `SeatLock`-কে ভ্যালিডেট করে স্থায়ী `Booking` তৈরি করে, একটি unique `PNR` জেনারেট করে এবং সিটটিকে ওই সেগমেন্টের জন্য `CONFIRMED` হিসেবে চিহ্নিত করে।
3. **`LOCKED` -> `AVAILABLE` (Auto-Release):**  
   যদি 5 মিনিটের মধ্যে পেমেন্ট সম্পন্ন না হয় (অর্থাৎ `now > expiresAt`) অথবা যাত্রী পেমেন্ট না করে চেকআউট বাতিল করেন, তবে লকটি মেয়াদোত্তীর্ণ (expired) হয়ে যায় এবং কোনো ম্যানুয়াল হস্তক্ষেপ ছাড়াই সিটটি স্বয়ংক্রিয়ভাবে আবার `AVAILABLE` অবস্থায় ফিরে আসে।
   - *Design Note:* কোনো query বা booking request আসার সময় `expiresAt > now` চেক করে active lock গণনা করতে হবে এবং পাশাপাশি একটি background cleanup job মেয়াদোত্তীর্ণ lock মুছে ফেলতে পারে, যাতে 5 মিনিট শেষ হওয়ার সাথে সাথেই সিটটি অন্যদের জন্য `AVAILABLE` দেখায়।

---

### 2.3 Booking Constraints (টিকিট বুকিংয়ের সীমাবদ্ধতা ও নিয়ম)

1. **Maximum Seat Limit (সর্বোচ্চ আসন সীমা):**
   - একজন `PASSENGER` একটি নির্দিষ্ট `Schedule`-এ সর্বোচ্চ **4 seats** বুক করতে পারবেন।
   - একটি `Booking`-এ সর্বোচ্চ ৪টি সিট নেওয়া যাবে, এবং একই `Schedule`-এ একজন ব্যবহারকারীর মোট সক্রিয় (`CONFIRMED` বা `LOCKED`) সিটের সংখ্যাও ৪টির বেশি হতে পারবে না (অর্থাৎ আগে ২টি বুক করে থাকলে, একই `Schedule`-এ নতুন করে সর্বোচ্চ ২টি সিট নিতে পারবেন)।
   - ৪টির বেশি সিট লক বা বুক করার চেষ্টা করলে সার্ভার থেকে `Validation Error` রিটার্ন করবে।

2. **Dynamic Fare Calculation (দূরত্ব-ভিত্তিক ভাড়া নির্ধারণ):**
   - ভাড়া ফিক্সড নয়; এটি যাত্রার শুরু ও শেষের `Station`-এর মধ্যকার দূরত্ব (`distance`) এবং নির্বাচিত `ClassType`-এর (`SHOVON_CHAIR`, `SNIGDHA`, `AC_B`) প্রতি কিলোমিটার/সেগমেন্ট হার অনুযায়ী হিসাব করা হবে।
   - সূত্রের মূল কাঠামো:
     ```text
     segmentDistance = abs(toStation.distanceFromOrigin - fromStation.distanceFromOrigin)
     baseFarePerSeat = max(minimumFare[ClassType], segmentDistance * ratePerKm[ClassType])
     totalFare = (baseFarePerSeat * seatCount) + serviceCharge + vat
     ```
   - `ClassType` অনুযায়ী ভাড়ার হার ক্রমানুসারে বাড়বে: `SHOVON_CHAIR < SNIGDHA < AC_B`।

3. **Cancellation Rules (টিকিট বাতিলের নিয়ম):**
   - কেবলমাত্র `CONFIRMED` অবস্থায় থাকা `Booking`-ই `CANCELLED` করা যাবে এবং শুধুমাত্র টিকিটের মালিক (`PASSENGER`) নিজের `PNR` দিয়ে তা বাতিল করতে পারবেন।
   - ট্রেন ছাড়ার নির্ধারিত সময়ের (`departureTime`) পর আর টিকিট ক্যানসেল করা যাবে না।
   - ট্রেন ছাড়ার কতক্ষণ আগে ক্যানসেল করা হচ্ছে, তার ওপর ভিত্তি করে **Refund Policy** প্রযোজ্য হবে (যেমন: নির্ধারিত সময়সীমার আগে ক্যানসেল করলে cancellation fee কেটে বাকি টাকা ফেরত দেওয়া হবে)।
   - কোনো `Booking` একবার `CANCELLED` হলে, ওই `Booking`-এর সাথে যুক্ত সব সিট ওই সেগমেন্টের জন্য সাথে সাথে আবার `AVAILABLE` হয়ে যাবে যাতে অন্য যাত্রীরা তা বুক করতে পারেন।

---

## 3. User Roles & Features (ফিচার তালিকা)

সিস্টেমে মোট ৩টি Role থাকবে: `PASSENGER`, `OPERATOR`, এবং `ADMIN`।

### 3.1 `PASSENGER` (যাত্রী)
একজন `PASSENGER` সিস্টেমে নিচের কাজগুলো করতে পারবেন:
- **Train Search:** যাত্রার তারিখ (`journeyDate`), শুরুর স্টেশন (`fromStation`) এবং গন্তব্য স্টেশন (`toStation`) দিয়ে চলমান `Schedule` ও প্রতি `ClassType`-এ খালি সিটের সংখ্যা খুঁজে দেখা।
- **Live Seat Map:** নির্দিষ্ট `Schedule` এবং `Coach` সিলেক্ট করে রিয়েল-টাইম সিট ম্যাপ দেখা—যেখানে requested segment অনুযায়ী কোন সিট `AVAILABLE`, `LOCKED`, এবং `CONFIRMED`/`BOOKED` অবস্থায় আছে তা আলাদাভাবে দেখা যাবে।
- **5-Minute Checkout (`SeatLock`):** পছন্দের সর্বোচ্চ ৪টি `AVAILABLE` সিট সিলেক্ট করে `5 minutes`-এর জন্য লক করা, কাউন্টডাউন টাইমার দেখা এবং পেমেন্ট সম্পন্ন করে `Booking` কনফার্ম করা।
- **QR E-Ticket:** কনফার্মড `Booking`-এর জন্য `PNR`, যাত্রীর তথ্য, সিট নম্বর এবং একটি verifiable **QR Code** যুক্ত ডিজিটাল ই-টিকিট দেখা ও ডাউনলোড করা।
- **Cancel Booking:** নিজের `Booking` ইতিহাস দেখা এবং নির্ধারিত নিয়মের মধ্যে থাকলে `CONFIRMED` টিকিট `CANCELLED` করা।

### 3.2 `OPERATOR` (অপারেটর / স্টেশন ও ট্রিপ স্টাফ)
একজন `OPERATOR` মাঠপর্যায়ে দৈনিক ট্রেন ও যাত্রী অপারেশন পরিচালনা করবেন:
- **QR E-Ticket & `PNR` Verification:** স্টেশন গেটে বা ট্রেনের ভেতরে যাত্রীর `PNR` বা `qrToken` স্ক্যান/সার্চ করে যাচাই করা যে টিকিটটি বৈধ `CONFIRMED` অবস্থায় আছে কি না (নাকি `CANCELLED` বা অবৈধ)।
- **Daily Schedule Status Management:** চলমান নির্দিষ্ট `Schedule`-এর অপারেশনাল অবস্থা আপডেট করা (`ACTIVE`, `DELAYED`, বা জরুরি অবস্থায় `CANCELLED`)।
- **Passenger Manifest & Live Seat Overview:** নির্দিষ্ট `Schedule`-এর বগি ও আসন অনুযায়ী কোন সিট `CONFIRMED`/`LOCKED`/`AVAILABLE` এবং যাত্রী তালিকা (`PNR` ও সিট নম্বরসহ) দেখা।
- **নিরাপত্তা সীমা (Restrictions):** `OPERATOR` নতুন `Station` বা `Train` তৈরি/ডিলিট করতে পারবেন না, `fareConfig` বদলাতে পারবেন না, এবং কোনো ইউজারের `role` বা `Payments` পরিবর্তন করতে পারবেন না।

### 3.3 `ADMIN` (অ্যাডমিন)
একজন `ADMIN` সিস্টেমের সম্পূর্ণ মাস্টার ডেটা, ফাইন্যান্স এবং ইউজার/অপারেটর পরিচালনা করবেন:
- **Manage Stations:** নতুন `Station` যোগ করা, স্টেশনের কোড/নাম ও দূরত্ব (`distanceFromOrigin`) আপডেট বা নিষ্ক্রিয় করা।
- **Manage Trains:** নতুন `Train` তৈরি করা, ট্রেনের রুট নির্ধারণ করা এবং প্রতিটি স্টেশনের `StopOrder` ও আগমন-প্রস্থানের সময়সূচি সেট করা।
- **Manage Coaches & Fares:** প্রতিটি `Train`-এ `Coach` যোগ করা, বগির `ClassType` (`SHOVON_CHAIR`, `SNIGDHA`, `AC_B`), মোট সিট বিন্যাস এবং `fareConfig` কনফিগার করা।
- **Manage Daily Schedules, Operators & Payments:** দৈনিক `Schedule` তৈরি, `OPERATOR` অ্যাকাউন্ট পরিচালনা এবং সমস্ত `Payments` অডিট দেখা।

---

## 4. Security & Concurrency Rules (নিরাপত্তা ও কনকারেন্সি নিয়ম)

### 4.1 Server-Side Fare Calculation Only (শুধুমাত্র সার্ভার-সাইড ভাড়া গণনা)
- ক্লায়েন্ট (Frontend / Mobile App) থেকে পাঠানো কোনো `fare`, `price`, `discount` বা `totalAmount` সার্ভার কখনোই বিশ্বাস করবে না।
- ক্লায়েন্ট শুধু পাঠাবে: `scheduleId`, `fromStationId`, `toStationId`, এবং নির্বাচিত `seatIds`।
- চেকআউট ও পেমেন্ট ভেরিফিকেশনের সময় **সার্ভার নিজেই** ডেটাবেস থেকে `Station`-এর দূরত্ব, `Coach`-এর `ClassType`, এবং সিস্টেমের অফিশিয়াল রেট অনুযায়ী `totalFare` নতুন করে হিসাব করবে এবং **SSLCommerz** সেশন তৈরি করার সময় সেই সার্ভার-হিসাবকৃত `amount` পাঠাবে। এতে কোনো ব্যবহারকারী request payload পরিবর্তন (tampering) করে কম দামে টিকিট কিনতে পারবে না।
- SSLCommerz থেকে IPN/Success callback আসার পর সার্ভার অবশ্যই `providerValidationId` (`val_id`) ব্যবহার করে SSLCommerz Validation API-তে সার্ভার-টু-সার্ভার যাচাই করবে এবং নিশ্চিত করবে যে গেটওয়ের পরিশোধিত `amount` ও `currency` (`BDT`) আমাদের `Payments` রেকর্ডের সাথে হুবহু মিলেছে।
- এছাড়া প্রতিটি API-তে Role-based Access Control (`PASSENGER` vs `OPERATOR` vs `ADMIN`) এবং ownership check বাধ্যতামূলক থাকবে (যেমন: এক যাত্রী অন্য যাত্রীর `PNR`, `Booking`, বা `Payment` দেখতে বা বাতিল করতে পারবেন না; এবং নতুন সাইন-আপে `role` সবসময় সার্ভার থেকে `"PASSENGER"` হিসেবে সেট হবে)।

### 4.2 Preventing Double-Booking under Concurrency (একই সময়ে দুইজনের সিট ক্লিক প্রতিরোধ)
যদি দুইজন `PASSENGER` (User A এবং User B) ঠিক একই মিলিসেকেন্ডে একই `Schedule` ও ওভারল্যাপিং সেগমেন্টের একই সিট (`Seat S1`) লক বা বুক করার চেষ্টা করেন, তবে সিস্টেম **Database Transaction + Atomic Locking** ব্যবহার করে double-booking ১০০% প্রতিরোধ করবে:

1. **Atomic Database Transaction & Row-Level / Advisory Locking:**  
   সিট লক করার request (`SeatLock` creation) অবশ্যই একটি database transaction (`SERIALIZABLE` অথবা `READ COMMITTED` + `SELECT ... FOR UPDATE` / pessimistic row lock on the target `Seat` বা `Schedule+Seat` row) এর ভেতরে চলবে।
   - এর ফলে User A এবং User B-এর request একই সাথে এলেও ডেটাবেস লেভেলে সেগুলো একের পর এক (sequentially) প্রসেস হবে।
2. **Re-Verify Overlap Inside Lock:**  
   Transaction-এর ভেতরে লক নেওয়ার পর সার্ভার পুনরায় Segment Overlap Formula (`existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder`) দিয়ে চেক করবে যে ওই সিটে কোনো active `Booking` (`CONFIRMED`) বা অ-মেয়াদোত্তীর্ণ `SeatLock` (`LOCKED` এবং `expiresAt > now`) আছে কি না।
3. **First-Wins & Deterministic Rejection:**  
   - User A আগে লক পেলে তার জন্য `SeatLock` (`LOCKED`) তৈরি হয়ে transaction commit হবে।
   - পরক্ষণেই User B-এর transaction ওই সিটে User A-এর active `SeatLock` দেখতে পাবে এবং সাথে সাথে `409 Conflict` ("Seat is already locked or booked for this segment") এরর দিয়ে request-টি প্রত্যাখ্যান করবে।
4. **Booking Confirmation Guard:**  
   পেমেন্ট গেটওয়ে থেকে callback আসার পর `Booking` কনফার্ম করার সময়ও সার্ভার একটি atomic transaction-এর ভেতরে যাচাই করবে যে:
   - `SeatLock` এখনো সংশ্লিষ্ট ব্যবহারকারীর নামেই আছে,
   - `SeatLock`-এর মেয়াদ (`expiresAt`) শেষ হয়ে যায়নি, এবং
   - কোনোভাবেই ওভারল্যাপিং `CONFIRMED` বুকিং আগে তৈরি হয়নি।  
   মেয়াদ শেষ হয়ে গেলে পেমেন্ট রিজেক্ট বা অটো-রিফান্ড প্রক্রিয়া শুরু হবে, কিন্তু কখনোই একই সিটে দুটি `Booking` তৈরি হতে দেওয়া হবে না।
