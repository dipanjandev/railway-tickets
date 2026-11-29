import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().trim().min(1).optional(),
  CLIENT_URL: z.string().url().default("http://localhost:3000"),
  BETTER_AUTH_SECRET: z.string().trim().min(1).optional(),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:5000"),
});

export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.flatten().fieldErrors;
  throw new Error(`Invalid environment variables: ${JSON.stringify(formatted)}`);
}

export const env: Env = parsed.data;
