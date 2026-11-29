export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <div className="mb-6 inline-flex items-center gap-3 rounded-full bg-emerald-50 px-4 py-1.5 text-sm font-medium text-emerald-700">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-5 w-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M7 17h10M6 13h12M7 4h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm2 13-2 3m10-3 2 3"
            />
          </svg>
          <span>RailSheba E-Ticketing Platform</span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Book Intercity Train Tickets with Live Segment Seat Locking
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
          Search trains by route and journey date, view real-time coach seat
          maps, hold seats safely for 5 minutes during checkout, and receive
          instant QR e-tickets.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="mb-3 h-6 w-6 text-emerald-600"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z"
              />
            </svg>
            <h2 className="font-semibold text-slate-900">Segment Search</h2>
            <p className="mt-1 text-sm text-slate-600">
              Smart route overlap checks keep downstream seats open for other
              passengers.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="mb-3 h-6 w-6 text-emerald-600"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z"
              />
            </svg>
            <h2 className="font-semibold text-slate-900">5-Minute Seat Lock</h2>
            <p className="mt-1 text-sm text-slate-600">
              Atomic seat locking prevents double-booking during concurrent
              checkout.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="mb-3 h-6 w-6 text-emerald-600"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 2h2m4-2v6h-6v-2"
              />
            </svg>
            <h2 className="font-semibold text-slate-900">QR E-Ticket</h2>
            <p className="mt-1 text-sm text-slate-600">
              Instant PNR generation with verifiable digital tickets and easy
              cancellation.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
