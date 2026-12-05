import type {
  ClassType,
  FareRule,
  RouteStop,
} from "../modules/train/train.model.ts";

// docs/SCHEMA_AND_API.md Section 1.5 ও 3.3 অনুযায়ী সার্ভার-ক্যালকুলেটেড ভাড়ার বিবরণ
export interface FareBreakdown {
  baseFarePerSeat: number;
  serviceCharge: number;
  vat: number;
  totalFare: number;
}

// প্রতি সিটে সার্ভিস চার্জ (docs/SCHEMA_AND_API.md অনুযায়ী: ২ সিটে ৪০ টাকা -> সিটপ্রতি ২০ টাকা)
const SERVICE_CHARGE_PER_SEAT = 20;
const VAT_RATE = 0;

/**
 * দুটি রুট স্টপের দূরত্বের পার্থক্য (কিলোমিটারে) বের করে।
 */
export function calculateSegmentDistanceKm(
  fromStop: Pick<RouteStop, "distanceFromOrigin">,
  toStop: Pick<RouteStop, "distanceFromOrigin">
): number {
  return Math.abs(toStop.distanceFromOrigin - fromStop.distanceFromOrigin);
}

/**
 * docs/RULES.md Section 2.3 ও 4.1 অনুযায়ী শুধুমাত্র সার্ভার-সাইডে সিটপ্রতি মূল ভাড়া হিসাব করে।
 * সূত্র: max(minimumFare[ClassType], segmentDistance * ratePerKm[ClassType])
 */
export function calculateSeatBaseFare(
  fareConfig: Record<ClassType, FareRule>,
  classType: ClassType,
  segmentDistanceKm: number
): number {
  const rule = fareConfig[classType];
  return Math.max(
    rule.minimumFare,
    Math.round(segmentDistanceKm * rule.ratePerKm)
  );
}

/**
 * নির্বাচিত সব সিটের ক্লাস অনুযায়ী মোট ভাড়া, সার্ভিস চার্জ এবং ভ্যাট হিসাব করে।
 * ক্লায়েন্ট থেকে পাঠানো কোনো ভাড়া বা ডিসকাউন্ট কখনোই বিশ্বাস করা হয় না।
 */
export function calculateBookingFareBreakdown(
  fareConfig: Record<ClassType, FareRule>,
  segmentDistanceKm: number,
  seatClassTypes: readonly ClassType[]
): {
  perSeatBaseFares: number[];
  fareBreakdown: FareBreakdown;
} {
  const perSeatBaseFares = seatClassTypes.map((classType) =>
    calculateSeatBaseFare(fareConfig, classType, segmentDistanceKm)
  );

  const seatCount = seatClassTypes.length;
  const totalBaseFare = perSeatBaseFares.reduce((sum, fare) => sum + fare, 0);
  const baseFarePerSeat =
    seatCount > 0 ? Math.round(totalBaseFare / seatCount) : 0;
  const serviceCharge = SERVICE_CHARGE_PER_SEAT * seatCount;
  const vat = Math.round(totalBaseFare * VAT_RATE);
  const totalFare = totalBaseFare + serviceCharge + vat;

  return {
    perSeatBaseFares,
    fareBreakdown: {
      baseFarePerSeat,
      serviceCharge,
      vat,
      totalFare,
    },
  };
}
