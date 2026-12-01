import Link from "next/link";

interface FooterLink {
  label: string;
  href: string;
}

interface PolicyGuideline {
  title: string;
  summary: string;
}

interface PaymentPartner {
  name: string;
  tag: string;
}

const QUICK_LINKS: readonly FooterLink[] = [
  { label: "Home", href: "/" },
  { label: "Search Trains", href: "/search" },
  { label: "My Tickets", href: "/my-tickets" },
  { label: "Verify E-Ticket", href: "/my-tickets" },
];

const PASSENGER_GUIDELINES: readonly PolicyGuideline[] = [
  {
    title: "5-Min Seat Lock Policy",
    summary: "Unpaid seats auto-release after 5 minutes.",
  },
  {
    title: "Cancellation & Refund Rules",
    summary: "Cancel via PNR prior to train departure.",
  },
  {
    title: "Journey Guidelines",
    summary: "Up to 4 seats per user on each schedule.",
  },
  {
    title: "Terms & Privacy",
    summary: "Server-calculated fares & protected PNR data.",
  },
];

const PAYMENT_PARTNERS: readonly PaymentPartner[] = [
  { name: "SSLCommerz", tag: "Gateway" },
  { name: "bKash", tag: "MFS" },
  { name: "Nagad", tag: "MFS" },
  { name: "VISA / Mastercard", tag: "Cards" },
];

function TrainEmblemIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      fill="none"
      className="h-6 w-6 text-white"
    >
      <rect
        x="6"
        y="4"
        width="16"
        height="16"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M9.5 8.5h9a1 1 0 0 1 1 1v3.5H8.5V9.5a1 1 0 0 1 1-1Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="10.25" cy="16.25" r="1.25" fill="#FCD34D" />
      <circle cx="17.75" cy="16.25" r="1.25" fill="#FCD34D" />
      <path
        d="M10 20 7.5 24m10.5-4 2.5 4M8.5 22.5h11"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className="h-4 w-4 shrink-0 text-emerald-400"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.75 4.75a1.5 1.5 0 0 1 1.5-1.5h2.1a1 1 0 0 1 .96.73l.64 2.25a1 1 0 0 1-.27.99l-1.1 1.1a11.05 11.05 0 0 0 4.1 4.1l1.1-1.1a1 1 0 0 1 .99-.27l2.25.64a1 1 0 0 1 .73.96v2.1a1.5 1.5 0 0 1-1.5 1.5h-.75C8.32 16.25 3.75 11.68 3.75 6v-1.25Z"
      />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className="h-4 w-4 shrink-0 text-emerald-400"
    >
      <rect x="2.75" y="4.5" width="14.5" height="11" rx="2" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m3.5 5.5 6.5 4.75 6.5-4.75"
      />
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className="h-4 w-4 shrink-0 text-emerald-400"
    >
      <path
        strokeLinejoin="round"
        d="M10 2.5 4 5v4.6c0 3.7 2.55 6.95 6 7.9 3.45-.95 6-4.2 6-7.9V5l-6-2.5Z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m7.75 10.25 1.5 1.5 3.25-3.5"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className="h-3.5 w-3.5 shrink-0 text-emerald-400"
    >
      <rect x="4.25" y="9" width="11.5" height="7.5" rx="1.75" />
      <path strokeLinecap="round" d="M6.75 9V6.75a3.25 3.25 0 1 1 6.5 0V9" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      className="h-3.5 w-3.5 text-emerald-500 transition-transform group-hover:translate-x-0.5"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m6 3.75 4.25 4.25L6 12.25"
      />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand & Mission */}
          <div className="lg:col-span-4">
            <Link
              href="/"
              className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 ring-1 ring-emerald-600/40">
                <TrainEmblemIcon />
              </span>
              <span className="flex flex-col">
                <span className="text-lg font-bold leading-none tracking-tight text-white">
                  RailSheba
                </span>
                <span className="mt-1 text-[10px] font-semibold leading-none tracking-[0.16em] text-emerald-400">
                  EXPRESS TICKETS
                </span>
              </span>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Official-grade digital ticketing for intercity rail travel across
              Bangladesh—built with live segment availability, 5-minute atomic
              seat locking, and instant QR boarding passes.
            </p>

            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
              <p className="text-xs font-semibold text-emerald-400">
                24/7 Railway Helpline
              </p>
              <div className="mt-2 flex flex-col gap-1.5 text-sm">
                <a
                  href="tel:131"
                  className="inline-flex items-center gap-2 font-medium text-white transition-colors hover:text-emerald-400"
                >
                  <PhoneIcon />
                  <span className="tabular-nums">Helpline: 131</span>
                </a>
                <a
                  href="mailto:support@railsheba.com"
                  className="inline-flex items-center gap-2 text-slate-300 transition-colors hover:text-emerald-400"
                >
                  <MailIcon />
                  <span>support@railsheba.com</span>
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-white">Quick Links</h2>
            <ul className="mt-4 space-y-2.5">
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="group inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                  >
                    <ChevronRightIcon />
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Passenger Guidelines */}
          <div className="lg:col-span-3">
            <h2 className="text-sm font-semibold text-white">
              Passenger Guidelines
            </h2>
            <ul className="mt-4 space-y-3">
              {PASSENGER_GUIDELINES.map((item) => (
                <li
                  key={item.title}
                  className="border-l-2 border-emerald-700/80 pl-3"
                >
                  <p className="text-sm font-medium text-slate-200">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {item.summary}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Verified Payments */}
          <div className="lg:col-span-3">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon />
              <h2 className="text-sm font-semibold text-white">
                Authorized Payment Partners
              </h2>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {PAYMENT_PARTNERS.map((partner) => (
                <div
                  key={partner.name}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2.5 transition-colors hover:border-emerald-700/70"
                >
                  <span className="text-xs font-semibold text-white">
                    {partner.name}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-400">
                    <LockIcon />
                    <span>{partner.tag}</span>
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              All fares are calculated server-side in BDT and verified directly
              with SSLCommerz before e-ticket issuance.
            </p>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            © 2026 RailSheba — Bangladesh Intercity E-Ticketing Platform. All
            rights reserved.
          </p>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-800/80 bg-emerald-950/60 px-3 py-1 text-emerald-300">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-emerald-500"
            />
            <span>Powered by Atomic Segment Booking</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
