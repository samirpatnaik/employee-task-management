import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import Employee from "../src/models/employee.model";
import Task from "../src/models/task.model";
import * as employeeService from "../src/services/employee.service";
import * as taskService from "../src/services/task.service";
import { AppError } from "../src/utils/appError";

const stub = <T extends object, K extends keyof T>(context: TestContext, target: T, key: K, value: T[K]): void => {
  const original = target[key];
  Object.defineProperty(target, key, { configurable: true, writable: true, value });
  context.after(() => Object.defineProperty(target, key, { configurable: true, writable: true, value: original }));
};

const queryChain = (result: unknown, observed: { sort?: unknown; skip?: number; limit?: number; populate?: unknown } = {}) => {
  const chain = {
    sort(value: unknown) { observed.sort = value; return chain; },
    skip(value: number) { observed.skip = value; return chain; },
    limit(value: number) { observed.limit = value; return chain; },
    populate(...value: unknown[]) { observed.populate = value; return chain; },
    then(resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) { return Promise.resolve(result).then(resolve, reject); },
  };
  return chain;
};

test("employee listing applies filters, escaped search, sort tie-break, and pagination", async (context) => {
  const observed: { filter?: unknown; sort?: unknown; skip?: number; limit?: number } = {};
  const rows = [{ _id: "e1" }];
  stub(context, Employee, "find", ((filter: unknown) => { observed.filter = filter; return queryChain(rows, observed); }) as typeof Employee.find);
  stub(context, Employee, "countDocuments", (async (filter: unknown) => { assert.deepEqual(filter, observed.filter); return 21; }) as typeof Employee.countDocuments);

  const result = await employeeService.getAllEmployees(2, 10, "a.b", "active", "Engineering", "name", "asc");
  assert.equal(observed.skip, 10);
  assert.equal(observed.limit, 10);
  assert.deepEqual(observed.sort, { name: 1, _id: 1 });
  assert.equal(result.pagination.totalPages, 3);
  assert.deepEqual((observed.filter as { status: string }).status, "active");
  const employeeFilter = observed.filter as { $or: Array<{ name: { $regex: string } }> };
  assert.equal(employeeFilter.$or[0]?.name.$regex, "a\\.b");
});

test("employee create, retrieve, update, and unassigned deletion delegate to model operations", async (context) => {
  const employee = { _id: "e1", name: "Ada" };
  stub(context, Employee.prototype, "save", (async function () { return employee; }) as typeof Employee.prototype.save);
  assert.equal(await employeeService.createEmployee({ name: "Ada", email: "a@example.com", department: "R&D", designation: "Engineer" }), employee);

  stub(context, Employee, "findById", (async () => employee) as typeof Employee.findById);
  assert.equal(await employeeService.getEmployeeById("e1"), employee);

  let updateOptions: unknown;
  stub(context, Employee, "findByIdAndUpdate", (async (_id: unknown, _data: unknown, options: unknown) => { updateOptions = options; return employee; }) as typeof Employee.findByIdAndUpdate);
  assert.equal(await employeeService.updateEmployee("e1", { name: "Updated" }), employee);
  assert.deepEqual(updateOptions, { new: true, runValidators: true });

  stub(context, Employee, "exists", (async () => ({ _id: "e1" })) as typeof Employee.exists);
  stub(context, Task, "exists", (async () => null) as typeof Task.exists);
  stub(context, Employee, "findByIdAndDelete", (async () => employee) as typeof Employee.findByIdAndDelete);
  assert.equal(await employeeService.deleteEmployee("e1"), employee);
});

test("employee deletion blocks assigned employees and returns null for missing employees", async (context) => {
  stub(context, Employee, "exists", (async () => ({ _id: "e1" })) as typeof Employee.exists);
  stub(context, Task, "exists", (async () => ({ _id: "t1" })) as typeof Task.exists);
  await assert.rejects(employeeService.deleteEmployee("e1"), (error: unknown) => error instanceof AppError && error.statusCode === 409);
  stub(context, Employee, "exists", (async () => null) as typeof Employee.exists);
  assert.equal(await employeeService.deleteEmployee("missing"), null);
});

test("task creation validates employee, maps relationship and date, and rejects missing employee", async (context) => {
  let created: Record<string, unknown> | undefined;
  stub(context, Employee, "exists", (async () => ({ _id: "e1" })) as typeof Employee.exists);
  stub(context, Task, "create", (async (data: Record<string, unknown>) => { created = data; return { _id: "t1" }; }) as typeof Task.create);
  const dueDate = "2026-12-01T00:00:00.000Z";
  const result = await taskService.createTask({ title: "Plan", description: "Notes", employeeId: "507f1f77bcf86cd799439011", dueDate });
  assert.equal(result._id, "t1");
  assert.equal(created?.dueDate instanceof Date, true);
  assert.equal((created?.employeeId as { toString(): string }).toString(), "507f1f77bcf86cd799439011");

  stub(context, Employee, "exists", (async () => null) as typeof Employee.exists);
  await assert.rejects(taskService.createTask({ title: "Plan", description: "Notes", employeeId: "507f1f77bcf86cd799439011" }), (error: unknown) => error instanceof AppError && error.statusCode === 404);
});

test("task listing applies filters, search, relationship, sorting and deterministic pagination", async (context) => {
  const observed: { filter?: unknown; sort?: unknown; skip?: number; limit?: number; populate?: unknown } = {};
  const rows = [{ _id: "t1" }];
  stub(context, Task, "find", ((filter: unknown) => { observed.filter = filter; return queryChain(rows, observed); }) as typeof Task.find);
  stub(context, Task, "countDocuments", (async () => 11) as typeof Task.countDocuments);

  const result = await taskService.getAllTasks(2, 5, "x+y", "todo", "high", "title", "asc", "507f1f77bcf86cd799439011");
  assert.equal(result.tasks, rows);
  assert.equal(result.pagination.totalPages, 3);
  assert.equal(observed.skip, 5);
  assert.equal(observed.limit, 5);
  assert.deepEqual(observed.sort, { title: 1, _id: 1 });
  const taskFilter = observed.filter as { employeeId: { toString(): string }; $or: Array<{ title: RegExp }> };
  assert.equal(taskFilter.$or[0]?.title.source, "x\\+y");
  assert.equal(taskFilter.employeeId.toString(), "507f1f77bcf86cd799439011");
});

test("task retrieval, update and deletion handle relationships and missing records", async (context) => {
  const task = { _id: "t1" };
  stub(context, Task, "findById", (() => queryChain(task, {})) as typeof Task.findById);
  assert.equal(await taskService.getTaskById("t1"), task);

  let updated: Record<string, unknown> | undefined;
  stub(context, Employee, "exists", (async () => ({ _id: "e2" })) as typeof Employee.exists);
  stub(context, Task, "findByIdAndUpdate", ((id: unknown, data: Record<string, unknown>) => {
    updated = data;
    assert.equal(id, "t1");
    return queryChain(task, {});
  }) as typeof Task.findByIdAndUpdate);
  assert.equal(await taskService.updateTask("t1", { employeeId: "507f1f77bcf86cd799439011", dueDate: null }), task);
  assert.equal(updated?.dueDate, null);
  assert.equal((updated?.employeeId as { toString(): string }).toString(), "507f1f77bcf86cd799439011");

  stub(context, Task, "findByIdAndDelete", (async () => task) as typeof Task.findByIdAndDelete);
  assert.equal(await taskService.deleteTask("t1"), task);
  stub(context, Task, "findByIdAndDelete", (async () => null) as typeof Task.findByIdAndDelete);
  await assert.rejects(taskService.deleteTask("missing"), (error: unknown) => error instanceof AppError && error.statusCode === 404);
});
