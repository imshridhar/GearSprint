import { connectDB } from "@gearsprint/shared/models";

export async function db() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in environment variables");
  }
  return connectDB(uri);
}
