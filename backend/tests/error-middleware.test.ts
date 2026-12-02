import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import type { Request, Response } from "express";
import { z } from "zod";
import errorMiddleware from "../src/middleware/error.middleware";
import { AppError } from "../src/utils/appError";

const responseRecorder = () => {
  let statusCode = 200;
  let body: unknown;
  const response = {
    status(code: number) { statusCode = code; return this; },
    json(value: unknown) { body = value; return this; },
  };
  return { response: response as unknown as Response, read: () => ({ statusCode, body }) };
};

const callMiddleware = (error: unknown) => {
  const recorder = responseRecorder();
  const request = { method: "GET", baseUrl: "/api", route: { path: "/items" } } as unknown as Request;
  errorMiddleware(error, request, recorder.response, () => undefined);
  return recorder.read();
};

test("formats Zod, Mongoose cast and validation errors safely", () => {
  const zodError = z.string().safeParse(12);
  assert.equal(zodError.success, false);
  if (!zodError.success) assert.deepEqual(callMiddleware(zodError.error), {
    statusCode: 400,
    body: { success: false, message: "Validation failed", errors: [{ field: "", message: "Invalid input: expected string, received number" }] },
  });

  const cast = new mongoose.Error.CastError("ObjectId", "bad-secret-value", "_id");
  assert.deepEqual(callMiddleware(cast), {
    statusCode: 400,
    body: { success: false, message: "Validation failed", errors: [{ field: "_id", message: "Invalid value for _id" }] },
  });

  const validation = new mongoose.Error.ValidationError();
  validation.addError("email", new mongoose.Error.ValidatorError({ message: "Email is invalid", path: "email", value: "private" }));
  assert.equal(callMiddleware(validation).statusCode, 400);
});

test("maps parser, duplicate-key, application, and unknown errors without leaking details", () => {
  assert.equal(callMiddleware({ type: "entity.parse.failed", message: "private parser info" }).statusCode, 400);
  assert.equal(callMiddleware({ type: "entity.too.large" }).statusCode, 413);
  assert.deepEqual(callMiddleware({ code: 11000, keyValue: { email: "private@example.com" } }), {
    statusCode: 409, body: { success: false, message: "Duplicate value already exists" },
  });
  assert.deepEqual(callMiddleware(new AppError("Conflict", 409)), { statusCode: 409, body: { success: false, message: "Conflict" } });

  const originalError = console.error;
  console.error = () => undefined;
  try {
    assert.deepEqual(callMiddleware(new Error("database-password")), {
      statusCode: 500, body: { success: false, message: "Internal server error" },
    });
  } finally {
    console.error = originalError;
  }
});
