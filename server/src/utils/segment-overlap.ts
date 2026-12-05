// সেগমেন্ট ওভারল্যাপ যাচাইয়ের ইনপুট ইন্টারফেস (docs/RULES.md Section 2.1 অনুযায়ী)
export interface SegmentOrderRange {
  fromOrder: number;
  toOrder: number;
}

/**
 * দুটি যাত্রা সেগমেন্টের মধ্যে কোনো সংঘর্ষ (overlap) আছে কি না তা যাচাই করে।
 * সূত্র: existing.fromOrder < req.toOrder && existing.toOrder > req.fromOrder
 */
export function hasSegmentOverlap(
  existing: SegmentOrderRange,
  requested: SegmentOrderRange
): boolean {
  return (
    existing.fromOrder < requested.toOrder &&
    existing.toOrder > requested.fromOrder
  );
}
