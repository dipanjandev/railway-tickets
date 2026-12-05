import { MongoClient, type ClientSession } from "mongodb";
import "dotenv/config";

const client = new MongoClient(process.env.MONGODB_URI as string);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    // সার্ভার স্টার্টআপেই Bookings কালেকশনের TTL ও ওভারল্যাপ ইনডেক্স নিশ্চিত করা হচ্ছে
    const { ensureBookingIndexes } = await import(
      "../modules/booking/booking.model.ts"
    );
    await ensureBookingIndexes();
    return client;
  } catch (err) {
    console.dir(err);
  }
}

export const db = client.db("railwayDB");

// MongoDB Replica Set-এ মাল্টি-ডকুমেন্ট ট্রানজেকশন চালানোর হেল্পার
// (স্ট্যান্ডঅ্যালোন ডেভেলপমেন্ট MongoDB-তে কোড 20 এরর এলে সরাসরি কলব্যাক চালাবে)
export async function withMongoTransaction<T>(
  work: (session?: ClientSession) => Promise<T>
): Promise<T> {
  const session = client.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const isStandaloneError =
      error instanceof Error &&
      "code" in error &&
      (error as { code?: unknown }).code === 20;
    if (isStandaloneError) {
      return await work(undefined);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
