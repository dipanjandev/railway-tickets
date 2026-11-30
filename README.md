# RailSheba — Railway Ticket Booking System

RailSheba is a full-stack Railway Ticket Booking System featuring **segment-aware seat availability**, **5-minute atomic seat locking**, **server-side dynamic fare calculation**, **Better Auth role-based access control (`PASSENGER` / `ADMIN`)**, and **QR e-tickets**.

## Project Blueprints

- [Domain Rules & Architecture (`docs/RULES.md`)](docs/RULES.md)
- [MongoDB Schema & REST API Contract (`docs/SCHEMA_AND_API.md`)](docs/SCHEMA_AND_API.md)
- [Implementation Roadmap (`docs/ROADMAP.md`)](docs/ROADMAP.md)
- [Step-by-Step Prompts (`docs/STEP_PROMPTS.md`)](docs/STEP_PROMPTS.md)

## Tech Stack

- **Backend (`/server`):** Node.js, Express, strict TypeScript, Mongoose, Zod, Better Auth, MongoDB
- **Frontend (`/client`):** Next.js (App Router), strict TypeScript, Tailwind CSS, inline SVG icons

---

## Setup Instructions

### Prerequisites

- **Node.js** v20+ (tested on v26.13.1)
- **MongoDB** (configured as a Replica Set when running multi-document seat-locking transactions)

---

### 1. Backend Setup (`/server`)

```bash
cd server
npm install
```

Create your environment file from `.env.example`:

```bash
cp .env.example .env
```

Update `server/.env` with your MongoDB connection string and secrets:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/railsheba?replicaSet=rs0
CLIENT_URL=http://localhost:3000
BETTER_AUTH_SECRET=replace-with-a-secure-random-32-char-secret
BETTER_AUTH_URL=http://localhost:5000
```

Run development server, typecheck, or production build:

```bash
npm run dev        # Start dev server with tsx watch
npm run typecheck  # Run tsc --noEmit
npm run build      # Compile TypeScript to dist/
npm start          # Run compiled dist/server.js
```

Verify server health endpoint:

```text
GET http://localhost:5000/api/health
```

---

### 2. Frontend Setup (`/client`)

```bash
cd client
npm install
```

Create your environment file from `.env.example`:

```bash
cp .env.example .env.local
```

Ensure `client/.env.local` points to your running backend:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

Run development server, typecheck, or production build:

```bash
npm run dev        # Start Next.js App Router dev server on http://localhost:3000
npm run typecheck  # Run tsc --noEmit
npm run build      # Build production Next.js bundle
npm start          # Start production Next.js server
```

> **Windows PowerShell Note:** If PowerShell execution policy blocks `npm`, use `npm.cmd` (e.g., `npm.cmd run build`).
