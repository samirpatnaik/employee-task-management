import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { AppError } from "../utils/appError";
import { ZodError } from "zod";

const errorMiddleware = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  const logUnexpectedError = () => {
    const route = _req.route?.path;
    console.error("Unhandled API error", {
      name: error instanceof Error ? error.name : "UnknownError",
      method: _req.method,
      route: typeof route === "string" ? `${_req.baseUrl}${route}` : _req.baseUrl || "unmatched route",
    });
  };

  if (error instanceof AppError) {
    if (error.statusCode >= 500) logUnexpectedError();
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (typeof error === "object" && error !== null && "type" in error) {
    const parserErrorType = error.type;
    if (parserErrorType === "entity.parse.failed") {
      return res.status(400).json({
        success: false,
        message: "Malformed JSON request body",
      });
    }
    if (parserErrorType === "entity.too.large") {
      return res.status(413).json({
        success: false,
        message: "Request body is too large",
      });
    }
    if (parserErrorType === "charset.unsupported" || parserErrorType === "encoding.unsupported") {
      return res.status(415).json({
        success: false,
        message: "Unsupported request encoding",
      });
    }
    if (parserErrorType === "request.aborted" || parserErrorType === "request.size.invalid") {
      return res.status(400).json({
        success: false,
        message: "Invalid request body",
      });
    }
    if (parserErrorType === "entity.verify.failed") {
      return res.status(403).json({
        success: false,
        message: "Request body verification failed",
      });
    }
  }

  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: [{
        field: error.path,
        message: `Invalid value for ${error.path}`,
      }],
    });
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: Object.values(error.errors).map((err) => ({
        field: err.path,
        message: err.message,
      })),
    });
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    return res.status(409).json({
      success: false,
      message: "Duplicate value already exists",
    });
  }

  logUnexpectedError();

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

export default errorMiddleware;
