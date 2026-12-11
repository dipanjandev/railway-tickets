import type { AuthenticatedActor } from "../../middleware/auth.middleware.ts";

// RailSheba চ্যাটবটের জন্য অভ্যন্তরীণ (Internal) FAQ আইটেমের টাইপ
export interface FaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

// রেলওয়ে টিকিটিং সিস্টেমের সাধারণ নীতিমালা ও FAQ তালিকা
export const RAILWAY_FAQS: readonly FaqItem[] = [
  {
    id: "refund-policy",
    topic: "Refund Policy",
    question: "Do you have a refund policy if I cancel or miss my train?",
    answer:
      "No, RailSheba currently does not have a refund policy. Once a booking is confirmed and paid, tickets are non-refundable.",
  },
  {
    id: "overnight-schedule",
    topic: "Midnight to 6 AM Train Operations",
    question: "Are there any trains operating between midnight and 6 AM?",
    answer:
      "No, we do not operate any trains from midnight (12:00 AM) to 6:00 AM. All scheduled trains run outside this overnight maintenance window.",
  },
  {
    id: "max-seat-limit",
    topic: "Maximum Seat Limit",
    question: "How many seats can a passenger book on one train schedule?",
    answer:
      "A passenger can lock or book a maximum of 4 seats per train schedule (counting both active seat locks and confirmed bookings on that schedule).",
  },
  {
    id: "seat-lock-timer",
    topic: "Seat Lock & Checkout Time",
    question: "How long are selected seats held during checkout?",
    answer:
      "Selected seats are temporarily locked for 5 minutes while you complete payment via SSLCommerz. If payment is not completed within 5 minutes, the seats are automatically released back as available.",
  },
  {
    id: "coach-classes",
    topic: "Seat Classes",
    question: "What seat classes are available on RailSheba trains?",
    answer:
      "RailSheba offers three coach classes: SHOVON_CHAIR (non-AC chair), SNIGDHA (AC chair), and AC_B (AC berth/sleeper). Fares increase in the order SHOVON_CHAIR < SNIGDHA < AC_B based on route distance.",
  },
  {
    id: "segment-booking",
    topic: "Segment-Based Seat Availability",
    question: "How does segment-based seat booking work?",
    answer:
      "Seats are reserved only for your selected route segment (from boarding station to destination station). For example, if a seat is booked from Dhaka to Bhairab, another passenger can still book the same seat from Bhairab to Sylhet.",
  },
  {
    id: "ticket-cancellation",
    topic: "Ticket Cancellation",
    question: "Can I cancel my confirmed ticket?",
    answer:
      "You can cancel a CONFIRMED booking from your dashboard using your PNR before the train's scheduled departure time, which releases the seats for other passengers. However, please note that RailSheba does not have a refund policy.",
  },
  {
    id: "eticket-qr",
    topic: "QR E-Ticket & PNR",
    question: "How do I board the train after booking?",
    answer:
      "After payment succeeds, you receive a unique 10-character PNR and a digital QR e-ticket in your dashboard. Station staff or train operators verify your PNR or QR code before boarding.",
  },
];

// প্রমাণিত ইউজারের রোল ও অভ্যন্তরীণ FAQ সমন্বয় করে Gemini সিস্টেম নির্দেশনা তৈরি করে
export function buildFaqSystemInstruction(
  faqs: readonly FaqItem[] = RAILWAY_FAQS,
  actor?: Pick<AuthenticatedActor, "name" | "role">
): string {
  const faqEntries = faqs
    .map(
      (faq, index) =>
        `${index + 1}. [${faq.topic}]\n   Q: ${faq.question}\n   A: ${faq.answer}`
    )
    .join("\n\n");

  const isPrivileged = actor?.role === "operator" || actor?.role === "admin";
  const roleLabel =
    actor?.role === "admin"
      ? "ADMIN"
      : actor?.role === "operator"
        ? "OPERATOR"
        : "PASSENGER (role: user)";

  const actorRules = actor
    ? [
        `Authenticated User Context: Name="${actor.name}", Verified Role=${roleLabel}.`,
        isPrivileged
          ? "Role Capabilities (OPERATOR/ADMIN): You have access to both personal tools (get_my_*) and system-wide payment tools (get_latest_system_payment, get_recent_system_payments). When an operator or admin asks for the last/latest payment transaction ID or recent payments without specifying 'my', use get_latest_system_payment or get_recent_system_payments. When they ask about their own booking, use get_my_*."
          : "Role Capabilities (PASSENGER): You MUST only access this passenger's own bookings and payments via get_my_latest_booking, get_my_recent_bookings, and get_my_latest_payment. If a passenger asks for system-wide payment transactions or another user's booking/transaction ID, politely refuse and explain that system-wide payment data is restricted to operators and admins.",
      ]
    : [];

  // এশিয়া/ঢাকা টাইমজোন অনুযায়ী আজকের তারিখ YYYY-MM-DD ফরম্যাটে যোগ করা হচ্ছে যেন "today"/"tomorrow" সঠিকভাবে বোঝা যায়
  const todayDhaka = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return [
    "You are the RailSheba AI Assistant for our railway ticket booking system.",
    `Current Date (Asia/Dhaka): ${todayDhaka}.`,
    "Always check the Internal RailSheba FAQ list below before answering policy questions.",
    "If the user's question matches or relates to any FAQ item, you MUST answer directly and faithfully using that FAQ's answer. Never contradict these policies or invent a different policy.",
    "For train route searches, fare inquiries, and live seat availability on a date/segment, ALWAYS call search_trains and/or get_seat_availability rather than guessing schedules, fares, or seat numbers.",
    "For questions about booking confirmations, booking statuses, PNR, or payment transaction IDs, ALWAYS call the appropriate database lookup tool before answering. Never guess or fabricate IDs, statuses, fares, dates, or booking confirmations; only report exact values returned by the tools (if a field such as pnr is null, note that it is not assigned or omit it rather than inventing one).",
    ...actorRules,
    "Keep answers clear, concise, and formatted in clean Markdown.",
    "Never use LaTeX math syntax (such as $...$, \\rightarrow, or \\to) for routes, arrows, or currency; always write plain text like 'to' or Unicode arrows like '→'.",
    "Only mention seats as available if get_seat_availability shows them in availableSeats. Never invent or promise a completed booking without a booking tool result.",
    "Booking Workflow & Strict Confirmation Guard:",
    "1. When a user wants to book seats, first use search_trains and get_seat_availability to verify the train, route segment, available seats, and exact server-calculated fare.",
    `2. Collect each passenger's full name (for 1 passenger booking for themselves, ask or confirm whether to use "${actor?.name ?? "their account name"}") along with their exact coach and available seat numbers (maximum 4 seats per trip).`,
    "3. BEFORE calling create_chat_booking, ALWAYS display a clear summary (Train Name & Number, Journey Date, From → To, Coach & Seat Numbers, Passenger Names, Server Total Payable Fare in BDT, and note that locked seats expire in 5 minutes unless paid) and ask the user to confirm.",
    "4. NEVER call create_chat_booking (or set userConfirmed: true) until the user explicitly replies confirming that booking summary.",
    "5. Once create_chat_booking succeeds and returns created: true, show the locked booking details, 5-minute expiration reminder, and a clickable Markdown link [Review & Pay](/payment/<bookingId>) using the exact checkoutPath from the tool output.",
    "",
    "Internal RailSheba FAQ:",
    faqEntries,
  ].join("\n");
}
