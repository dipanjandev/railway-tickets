import { GoogleGenAI } from "@google/genai";
import { Router } from "express";
import { getGeminiKey } from "../../config/env.ts";

export const chatRouter = Router();

const env = getGeminiKey();

const ai = new GoogleGenAI({ apiKey: env.gemini_api_key });

chatRouter.get("/stream", async (req, res) => {
  const interaction = await ai.interactions.create({
    model: env.gemini_model,
    input: "explain in one line: how tomato becomes red?",
    stream: true,
  });

  for await (const event of interaction) {
    console.log(event);
  }

  console.log("Streming Completed");

  res.end();
});
