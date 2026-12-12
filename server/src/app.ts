import cors from "cors";
import "dotenv/config";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import router from "./routes/index.ts";

const app: Express = express();

app.use(express.urlencoded({ extended: true }));

// Next.js ক্লায়েন্ট থেকে API রিকোয়েস্ট ও JSON বডি গ্রহণ করার জন্য CORS ও express.json() চালু করা হলো
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json());

app.use("/api/v1", router);

app.get("/", (_req: Request, res: Response) => {
  res.send("Hello Rail Buddy!");
});

// ১. ভুল রুটের জন্য 404 হ্যান্ডলার (ঐচ্ছিক কিন্তু ভালো প্র্যাকটিস)
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: "Requested API endpoint does not exist.",
    },
  });
});

// ২. গ্লোবাল এরর হ্যান্ডলার (সব রুটের একদম নিচে থাকবে)
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err.message === "UNAUTHORIZED") {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required to access this resource.",
      },
    });
    return;
  }

  console.error("Unhandled Error:", err);
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: err.message || "Something went wrong on the server.",
    },
  });
});

// app.listen(3000);
export default app;
