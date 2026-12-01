import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type PaymentProvider = "SSLCOMMERZ";
export type PaymentCurrency = "BDT";
export type PaymentStatus =
  | "INITIATED"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";

export interface IPayment {
  _id?: ObjectId;
  bookingId: ObjectId;
  userId: ObjectId;
  provider: PaymentProvider;
  providerTransactionId: string;
  providerValidationId?: string;
  sessionKey?: string;
  status: PaymentStatus;
  amount: number;
  currency: PaymentCurrency;
  bankTransactionId?: string;
  cardType?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const paymentCollection = db.collection<IPayment>("payments");
