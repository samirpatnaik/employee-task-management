import test from "node:test";
import assert from "node:assert/strict";
import { createEmployeeSchema, updateEmployeeSchema } from "../src/validators/employee.validator";
import { createTaskSchema, updateTaskSchema } from "../src/validators/task.validator";

test("employee creation trims fields and rejects whitespace-only required fields", () => {
  const parsed = createEmployeeSchema.safeParse({
    name: "  Ada Lovelace  ", email: " ada@example.com ", department: " Engineering ", designation: " Analyst ",
  });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.name, "Ada Lovelace");
  assert.equal(createEmployeeSchema.safeParse({ name: "  ", email: "bad", department: " ", designation: " " }).success, false);
});

test("employee updates require at least one recognized field", () => {
  assert.equal(updateEmployeeSchema.safeParse({}).success, false);
  assert.equal(updateEmployeeSchema.safeParse({ name: "  Grace Hopper " }).success, true);
});

test("task creation rejects malformed employee IDs and dates and trims text", () => {
  const base = { title: "  Plan release ", description: "  Prepare notes  ", employeeId: "a".repeat(24) };
  const parsed = createTaskSchema.safeParse(base);
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.title, "Plan release");
  assert.equal(createTaskSchema.safeParse({ ...base, employeeId: "bad" }).success, false);
  assert.equal(createTaskSchema.safeParse({ ...base, dueDate: "not-a-date" }).success, false);
});

test("task updates reject empty payloads and invalid values", () => {
  assert.equal(updateTaskSchema.safeParse({}).success, false);
  assert.equal(updateTaskSchema.safeParse({ dueDate: null }).success, true);
  assert.equal(updateTaskSchema.safeParse({ employeeId: "bad" }).success, false);
});
