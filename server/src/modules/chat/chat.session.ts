import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import { AuthError } from "../../middleware/auth.middleware.ts";

// প্রতিটি চ্যাট মেসেজ টার্নের ডেটাবেজ রেকর্ড টাইপ
export interface ChatTurnRecord {
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
}

// মাল্টি-টার্ন চ্যাট কনভারসেশনের মেমোরি ধরে রাখার জন্য MongoDB ডকুমেন্ট টাইপ
export interface IChatSession {
  _id?: ObjectId;
  conversationId: string;
  userId: ObjectId;
  lastInteractionId?: string;
  turns: ChatTurnRecord[];
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

const CHAT_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_STORED_TURNS = 20;

export const chatSessionCollection = db.collection<IChatSession>("chat_sessions");

let indexInitPromise: Promise<void> | null = null;

// chat_sessions কালেকশনে ইউনিক কনভারসেশন আইডি ও ২৪ ঘণ্টার TTL ইনডেক্স নিশ্চিত করে
export async function ensureChatSessionIndexes(): Promise<void> {
  if (!indexInitPromise) {
    indexInitPromise = (async () => {
      await chatSessionCollection.createIndex(
        { conversationId: 1 },
        { unique: true }
      );
      await chatSessionCollection.createIndex({ userId: 1, updatedAt: -1 });
      await chatSessionCollection.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 }
      );
    })().catch((error: unknown) => {
      indexInitPromise = null;
      throw error;
    });
  }

  await indexInitPromise;
}

// নির্ধারিত conversationId-এর সেশন খুঁজে বের করে এবং প্রমাণিত ইউজারের মালিকানা (ownership) যাচাই করে
export async function loadChatSession(
  conversationId: string,
  userId: ObjectId
): Promise<IChatSession | null> {
  await ensureChatSessionIndexes();

  const existing = await chatSessionCollection.findOne({ conversationId });
  if (!existing) {
    return null;
  }

  // Zero Client Trust: অন্য ইউজারের conversationId ব্যবহার করার চেষ্টা করলে 403 ব্লক করা হবে
  if (!existing.userId.equals(userId)) {
    throw new AuthError(
      403,
      "FORBIDDEN",
      "You do not have permission to access this chat session."
    );
  }

  return existing;
}

// যদি Gemini-তে সংরক্ষিত previous_interaction_id কাজ না করে, তবে সংরক্ষিত টার্নগুলো থেকে কনটেক্সট প্রম্পট বানায়
export function buildFallbackContextInput(
  turns: readonly ChatTurnRecord[],
  latestMessage: string
): string {
  if (turns.length === 0) {
    return latestMessage;
  }

  const transcript = turns
    .map((turn) =>
      `${turn.role === "user" ? "User" : "Assistant"}: ${turn.content}`
    )
    .join("\n\n");

  return [
    "Previous conversation history (for continuity):",
    transcript,
    "",
    `Latest user message: ${latestMessage}`,
  ].join("\n");
}

export interface SaveChatTurnInput {
  conversationId: string;
  userId: ObjectId;
  lastInteractionId?: string;
  userMessage: string;
  assistantReply: string;
}

// সফল চ্যাট রেসপন্স শেষে latest interaction ID এবং সর্বশেষ কথোপকথন টার্ন ডেটাবেজে সেভ করে
export async function saveChatTurn(input: SaveChatTurnInput): Promise<void> {
  await ensureChatSessionIndexes();

  const now = new Date();
  const expiresAt = new Date(now.getTime() + CHAT_SESSION_TTL_MS);

  const newTurns: ChatTurnRecord[] = [
    { role: "user", content: input.userMessage, createdAt: now },
  ];

  const trimmedReply = input.assistantReply.trim();
  if (trimmedReply) {
    newTurns.push({
      role: "assistant",
      content: trimmedReply,
      createdAt: now,
    });
  }

  await chatSessionCollection.updateOne(
    { conversationId: input.conversationId, userId: input.userId },
    {
      $setOnInsert: {
        conversationId: input.conversationId,
        userId: input.userId,
        createdAt: now,
      },
      $set: {
        updatedAt: now,
        expiresAt,
        ...(input.lastInteractionId
          ? { lastInteractionId: input.lastInteractionId }
          : {}),
      },
      $push: {
        turns: {
          $each: newTurns,
          $slice: -MAX_STORED_TURNS,
        },
      },
    },
    { upsert: true }
  );
}
