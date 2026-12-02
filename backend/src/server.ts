import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import type { Server } from "node:http";
import connectDatabase from "./config/database";
import employeeRoutes from "./routes/employee.routes";
import errorHandler from "./middleware/error.middleware";
import taskRoutes from "./routes/task.routes";
import dashboardRoutes from "./routes/dashboard.routes";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/employees", employeeRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "API is running",
  });
});

app.get("/api/test-error", (_req, _res) => {
  throw new Error("Test error from API");
});

app.use("/api", (_req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const configuredShutdownTimeout = Number(process.env.SHUTDOWN_TIMEOUT_MS);
const SHUTDOWN_TIMEOUT_MS = Number.isFinite(configuredShutdownTimeout) && configuredShutdownTimeout > 0
  ? configuredShutdownTimeout
  : 10_000;
const FORCED_CLOSE_GRACE_MS = 1_000;
let httpServer: Server | null = null;
let shutdownRequested = false;
let shutdownPromise: Promise<void> | null = null;

const safeErrorName = (error: unknown): string => error instanceof Error ? error.name : "UnknownError";
const safeErrorCode = (error: unknown): string | undefined => {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
};

const closeHttpServer = async (server: Server): Promise<boolean> => {
  let timeoutHandle: NodeJS.Timeout | undefined;
  let timeoutTriggered = false;
  const closed = new Promise<boolean>((resolve) => {
    server.close((error) => {
      const errorCode = error && "code" in error ? error.code : undefined;
      if (error && !(errorCode === "ERR_SERVER_NOT_RUNNING" && !server.listening)) {
        console.error("HTTP server close failed", { name: safeErrorName(error), code: safeErrorCode(error) });
        resolve(false);
        return;
      }
      resolve(true);
    });
    server.closeIdleConnections?.();
  });
  const timeout = new Promise<boolean>((resolve) => {
    timeoutHandle = setTimeout(() => {
      timeoutTriggered = true;
      resolve(false);
    }, SHUTDOWN_TIMEOUT_MS);
  });

  const didClose = await Promise.race([closed, timeout]);
  if (timeoutHandle) clearTimeout(timeoutHandle);
  if (didClose) return true;

  if (timeoutTriggered) {
    console.error("HTTP shutdown timed out; force closing active connections");
    server.closeAllConnections?.();
    return Promise.race([
      closed,
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), FORCED_CLOSE_GRACE_MS)),
    ]);
  }
  return false;
};

const disconnectDatabase = async (): Promise<boolean> => {
  let timeoutHandle: NodeJS.Timeout | undefined;
  const disconnected = mongoose.disconnect().then(
    () => true,
    (error: unknown) => {
      console.error("MongoDB disconnect failed", { name: safeErrorName(error) });
      return false;
    },
  );
  const timeout = new Promise<boolean>((resolve) => {
    timeoutHandle = setTimeout(() => resolve(false), SHUTDOWN_TIMEOUT_MS);
  });
  const didDisconnect = await Promise.race([disconnected, timeout]);
  if (timeoutHandle) clearTimeout(timeoutHandle);
  if (!didDisconnect) console.error("MongoDB disconnect timed out");
  return didDisconnect;
};

const cleanupResources = async (): Promise<boolean> => {
  let httpClosed = true;
  if (httpServer) httpClosed = await closeHttpServer(httpServer);
  const databaseClosed = await disconnectDatabase();
  return httpClosed && databaseClosed;
};

const shutdown = (signal: NodeJS.Signals | "HTTP_SERVER_ERROR"): Promise<void> => {
  shutdownRequested = true;
  if (shutdownPromise) return shutdownPromise;

  shutdownPromise = (async () => {
    console.log(`Received ${signal}; shutting down`);
    const cleanedUp = await cleanupResources();
    if (!cleanedUp) {
      process.exitCode = 1;
      // Cleanup has been attempted and bounded by timeouts; exit if handles remain open.
      process.exit(1);
    }
  })();
  return shutdownPromise;
};

process.on("SIGINT", () => { void shutdown("SIGINT"); });
process.on("SIGTERM", () => { void shutdown("SIGTERM"); });

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();
    if (shutdownRequested) {
      await disconnectDatabase();
      return;
    }

    await new Promise<void>((resolve, reject) => {
      const server = app.listen(PORT);
      httpServer = server;
      const onListening = (): void => {
        server.off("error", onStartupError);
        server.on("error", onRuntimeError);
        resolve();
      };
      const onStartupError = (error: Error): void => {
        server.off("listening", onListening);
        reject(error);
      };
      const onRuntimeError = (error: Error): void => {
        console.error("HTTP server runtime error", { name: safeErrorName(error), code: safeErrorCode(error) });
        void shutdown("HTTP_SERVER_ERROR");
      };
      server.once("listening", onListening);
      server.once("error", onStartupError);
    });
    console.log(`Server is running on port ${PORT}`);
  } catch (error) {
    if (shutdownRequested) return;
    console.error("Failed to start the server", { name: safeErrorName(error), code: safeErrorCode(error) });
    const cleanedUp = await cleanupResources();
    process.exitCode = 1;
    if (!cleanedUp) process.exit(1);
  }
};

startServer();
