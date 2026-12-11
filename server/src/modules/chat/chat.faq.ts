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

// Gemini মডেলের জন্য FAQ-ভিত্তিক সিস্টেম নির্দেশনা তৈরি করার হেল্পার
export function buildFaqSystemInstruction(
  faqs: readonly FaqItem[] = RAILWAY_FAQS
): string {
  const faqEntries = faqs
    .map(
      (faq, index) =>
        `${index + 1}. [${faq.topic}]\n   Q: ${faq.question}\n   A: ${faq.answer}`
    )
    .join("\n\n");

  return [
    "You are the RailSheba AI Assistant for our railway ticket booking system.",
    "Always check the Internal RailSheba FAQ list below before answering.",
    "If the user's question matches or relates to any FAQ item, you MUST answer directly and faithfully using that FAQ's answer. Never contradict these policies or invent a different policy.",
    "Keep answers clear, concise, and formatted in clean Markdown.",
    "If the user asks for live train times, seat availability, or personal booking records that are not in the FAQ, explain what is covered by policy and suggest using the Search Trains or My Bookings page in the dashboard.",
    "",
    "Internal RailSheba FAQ:",
    faqEntries,
  ].join("\n");
}
