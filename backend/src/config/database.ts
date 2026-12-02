import mongoose from "mongoose";

const connectDatabase = async (): Promise<void> => {
  const mongoURI = process.env.MONGODB_URI;
  if (!mongoURI) {
    throw new Error("MONGODB_URI is not defined in environment variables");
  }
  await mongoose.connect(mongoURI);
  console.log("MongoDB connected successfully");
};

export default connectDatabase;
