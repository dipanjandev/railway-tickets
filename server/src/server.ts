import app from "./app.ts";
import { connectToMongoDB } from "./config/db.ts";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectToMongoDB();
    app.listen(PORT, () => {
      console.log(`server is running on port: ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to mongodb", error);
    process.exit(1);
  }
};

startServer();

// app.listen(5000, () => {
//   connectToMongoDB();
// });
