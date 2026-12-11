import { GoogleGenAI } from "@google/genai";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { getGeminiKey } from "../../config/env.ts";
import { buildFaqSystemInstruction } from "./chat.faq.ts";

export const chatRouter = Router();

const env = getGeminiKey();

const ai = new GoogleGenAI({ apiKey: env.gemini_api_key });

// চ্যাট রিকোয়েস্ট বডি যাচাইয়ের জন্য Zod স্কিমা
const createChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message is required.")
    .max(4000, "Message is too long."),
});

// সিম্পল টেস্ট রুট (GET /api/v1/chats/general)
chatRouter.get("/general", async (_req: Request, res: Response): Promise<void> => {
  if (!env.gemini_api_key || !env.gemini_model) {
    res.status(500).json({
      success: false,
      error: {
        code: "GEMINI_NOT_CONFIGURED",
        message: "Gemini API key or model is not configured.",
      },
    });
    return;
  }

  const interaction = await ai.interactions.create({
    model: env.gemini_model,
    input: "explain in one line: how tomato becomes red?",
    stream: true,
  });

  for await (const event of interaction) {
    console.log(event);
  }

  console.log("Streaming Completed");
  res.end();
});

// POST /api/v1/chats — ক্লায়েন্ট থেকে পাঠানো টেক্সট নিয়ে Gemini থেকে স্ট্রিমিং রেসপন্স পাঠায়
chatRouter.post("/", async (req: Request, res: Response): Promise<void> => {
  const parsed = createChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please provide a valid chat message.",
        details: parsed.error.flatten().fieldErrors,
      },
    });
    return;
  }

  if (!env.gemini_api_key || !env.gemini_model) {
    res.status(500).json({
      success: false,
      error: {
        code: "GEMINI_NOT_CONFIGURED",
        message: "Gemini API key or model is not configured on the server.",
      },
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: env.gemini_model,
      system_instruction: buildFaqSystemInstruction(),
      input: parsed.data.message,
      stream: true,
    });

    // টেক্সট স্ট্রিম পাঠানোর জন্য রেসপন্স হেডার সেট করা হচ্ছে
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    let isClosed = false;
    req.on("close", () => {
      isClosed = true;
    });

    for await (const event of interaction) {
      if (isClosed) {
        break;
      }
      if (event.event_type === "step.delta" && event.delta.type === "text") {
        res.write(event.delta.text);
      } else if (event.event_type === "error") {
        throw new Error(event.error?.message ?? "Gemini interaction stream failed.");
      }
    }

    res.end();
  } catch (error) {
    console.error("Chat interaction failed:", error);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: {
          code: "CHAT_FAILED",
          message:
            error instanceof Error
              ? error.message
              : "Failed to generate chat response.",
        },
      });
      return;
    }

    res.end();
  }
});
