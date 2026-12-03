import cors from "cors";
import "dotenv/config";
import express, { type Express, type Request, type Response } from "express";
import router from "./routes/index.ts";

const app: Express = express();

// Next.js ক্লায়েন্ট থেকে API রিকোয়েস্ট ও JSON বডি গ্রহণ করার জন্য CORS ও express.json() চালু করা হলো
app.use(
  cors({
    origin: process.env.CLIENT_URL ?? "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());

app.use("/api/v1", router);

app.get("/", (_req: Request, res: Response) => {
  res.send("Hello Rail Buddy!");
});

// app.listen(3000);
export default app;
