import { GoogleGenAI, type Interactions } from "@google/genai";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { getGeminiKey } from "../../config/env.ts";
import {
  AuthError,
  readHeaderUserId,
  resolveActorFromHeaders,
} from "../../middleware/auth.middleware.ts";
import { buildFaqSystemInstruction, RAILWAY_FAQS } from "./chat.faq.ts";
import { executeChatTool, getChatToolsForActor } from "./chat.tools.ts";

export const chatRouter = Router();

const env = getGeminiKey();

const ai = new GoogleGenAI({ apiKey: env.gemini_api_key });

const MAX_TOOL_ROUNDS = 4;

// চ্যাট রিকোয়েস্ট বডি যাচাইয়ের জন্য Zod স্কিমা
const createChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message is required.")
    .max(4000, "Message is too long."),
});

interface PendingToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  argumentChunks: string;
}

// স্ট্রিমিং আর্গুমেন্ট চাংক থাকলে সেগুলো নিরাপদে অবজেক্টে রূপান্তর করে
function resolveToolArguments(call: PendingToolCall): Record<string, unknown> {
  if (Object.keys(call.arguments).length > 0) {
    return call.arguments;
  }

  const trimmed = call.argumentChunks.trim();
  if (!trimmed) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // স্ট্রিমিং চাংক পার্স ব্যর্থ হলে ডিফল্ট খালি অবজেক্ট ব্যবহার করা হবে
  }

  return {};
}

// প্রথম টেক্সট চাংক পাঠানোর আগে স্ট্রিমিং হেডার সেট করে যাতে এরর হলে JSON রেসপন্স পাঠানো যায়
function ensureStreamHeaders(res: Response): void {
  if (res.headersSent) {
    return;
  }
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
}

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

// POST /api/v1/chats — প্রমাণিত ইউজারের রোল অনুযায়ী ডেটা ও FAQ সহ Gemini থেকে স্ট্রিমিং রেসপন্স পাঠায়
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

  let actor;
  try {
    // Zero Client Trust: সেশন কুকি বা হেডার থেকে ডেটাবেজ-যাচাইকৃত ইউজার ও রোল বের করা হচ্ছে
    actor = await resolveActorFromHeaders(
      req.headers.cookie,
      readHeaderUserId(req)
    );
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }

    console.error("Chat auth resolution failed:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to verify authentication session.",
      },
    });
    return;
  }

  let isClosed = false;
  req.on("close", () => {
    isClosed = true;
  });

  const tools = getChatToolsForActor(actor);
  const systemInstruction = buildFaqSystemInstruction(RAILWAY_FAQS, actor);

  try {
    let previousInteractionId: string | undefined;
    let currentInput: Interactions.InteractionCreateParamsStreaming["input"] =
      parsed.data.message;

    // প্রয়োজনে মডেল একাধিক ধাপে ডেটাবেজ টুল কল করে চূড়ান্ত স্ট্রিমিং উত্তর তৈরি করবে
    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      if (isClosed) {
        break;
      }

      const params: Interactions.InteractionCreateParamsStreaming = {
        model: env.gemini_model,
        system_instruction: systemInstruction,
        input: currentInput,
        tools,
        stream: true,
        ...(previousInteractionId
          ? { previous_interaction_id: previousInteractionId }
          : {}),
      };

      const interactionStream = await ai.interactions.create(params);
      const pendingCalls = new Map<number, PendingToolCall>();
      let roundInteractionId: string | undefined;

      for await (const event of interactionStream) {
        if (isClosed) {
          break;
        }

        if (event.event_type === "interaction.created") {
          roundInteractionId = event.interaction.id;
        } else if (event.event_type === "interaction.completed") {
          roundInteractionId = event.interaction.id;
        } else if (
          event.event_type === "step.start" &&
          event.step.type === "function_call"
        ) {
          pendingCalls.set(event.index, {
            id: event.step.id,
            name: event.step.name,
            arguments: event.step.arguments ?? {},
            argumentChunks: "",
          });
        } else if (event.event_type === "step.delta") {
          if (event.delta.type === "text") {
            ensureStreamHeaders(res);
            res.write(event.delta.text);
          } else if (event.delta.type === "arguments_delta") {
            const pending = pendingCalls.get(event.index);
            if (pending && event.delta.arguments) {
              pending.argumentChunks += event.delta.arguments;
            }
          }
        } else if (event.event_type === "error") {
          throw new Error(
            event.error?.message ?? "Gemini interaction stream failed."
          );
        }
      }

      if (isClosed || pendingCalls.size === 0) {
        break;
      }

      if (!roundInteractionId) {
        throw new Error(
          "Missing interaction ID while resolving tool calls."
        );
      }

      // প্রতিটি অনুরোধকৃত ডেটাবেজ টুল প্রমাণিত actor-এর অনুমতির ভেতর চালিয়ে ফলাফল ফেরত দেওয়া হচ্ছে
      const toolResults: Interactions.FunctionResultStep[] = [];
      for (const call of pendingCalls.values()) {
        const args = resolveToolArguments(call);
        const execution = await executeChatTool(call.name, args, actor);
        toolResults.push({
          type: "function_result",
          call_id: call.id,
          name: call.name,
          is_error: execution.isError,
          result: execution.data,
        });
      }

      previousInteractionId = roundInteractionId;
      currentInput = toolResults;
    }

    ensureStreamHeaders(res);
    res.end();
  } catch (error: unknown) {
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
