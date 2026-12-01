import "dotenv/config";
import { createHash } from "node:crypto";
import mongoose, { Types } from "mongoose";
import connectDatabase from "../config/database";
import Employee from "../models/employee.model";
import Task from "../models/task.model";

type EmployeeSeed = {
  name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  status: "active" | "inactive";
};

type TaskStatus = "todo" | "in-progress" | "completed";
type TaskPriority = "low" | "medium" | "high";
type TaskSeed = {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueOffsetDays: number | null;
};

const SEED_KEY = "workforce-development-seed-v1";
const SEED_MARKER_ID = new Types.ObjectId(
  createHash("sha256").update(SEED_KEY).digest("hex").slice(0, 24),
);

const employeeSeeds: EmployeeSeed[] = [
  { name: "Avery Morgan", email: "avery.morgan@workforce-seed.example.test", phone: "+1-202-555-0101", department: "Engineering", designation: "Senior Software Engineer", status: "active" },
  { name: "Jordan Patel", email: "jordan.patel@workforce-seed.example.test", phone: "+1-202-555-0102", department: "Engineering", designation: "Frontend Engineer", status: "active" },
  { name: "Casey Nguyen", email: "casey.nguyen@workforce-seed.example.test", phone: "+1-202-555-0103", department: "Engineering", designation: "Backend Engineer", status: "active" },
  { name: "Riley Brooks", email: "riley.brooks@workforce-seed.example.test", phone: "+1-202-555-0104", department: "Engineering", designation: "QA Engineer", status: "active" },
  { name: "Taylor Kim", email: "taylor.kim@workforce-seed.example.test", phone: "+1-202-555-0105", department: "Engineering", designation: "Engineering Manager", status: "active" },
  { name: "Morgan Ellis", email: "morgan.ellis@workforce-seed.example.test", phone: "+1-202-555-0106", department: "HR", designation: "People Operations Partner", status: "active" },
  { name: "Jamie Rivera", email: "jamie.rivera@workforce-seed.example.test", phone: "+1-202-555-0107", department: "HR", designation: "Recruiter", status: "active" },
  { name: "Quinn Foster", email: "quinn.foster@workforce-seed.example.test", phone: "+1-202-555-0108", department: "HR", designation: "HR Coordinator", status: "active" },
  { name: "Drew Bennett", email: "drew.bennett@workforce-seed.example.test", phone: "+1-202-555-0109", department: "HR", designation: "Learning Specialist", status: "active" },
  { name: "Skyler James", email: "skyler.james@workforce-seed.example.test", phone: "+1-202-555-0110", department: "Marketing", designation: "Content Strategist", status: "active" },
  { name: "Emerson Clark", email: "emerson.clark@workforce-seed.example.test", phone: "+1-202-555-0111", department: "Marketing", designation: "Campaign Manager", status: "active" },
  { name: "Reese Thompson", email: "reese.thompson@workforce-seed.example.test", phone: "+1-202-555-0112", department: "Marketing", designation: "Brand Designer", status: "active" },
  { name: "Cameron Lee", email: "cameron.lee@workforce-seed.example.test", phone: "+1-202-555-0113", department: "Marketing", designation: "Marketing Analyst", status: "active" },
  { name: "Parker Davis", email: "parker.davis@workforce-seed.example.test", phone: "+1-202-555-0114", department: "Finance", designation: "Financial Analyst", status: "active" },
  { name: "Rowan Wilson", email: "rowan.wilson@workforce-seed.example.test", phone: "+1-202-555-0115", department: "Finance", designation: "Accounts Specialist", status: "active" },
  { name: "Finley Carter", email: "finley.carter@workforce-seed.example.test", phone: "+1-202-555-0116", department: "Finance", designation: "Finance Manager", status: "active" },
  { name: "Dakota Reed", email: "dakota.reed@workforce-seed.example.test", phone: "+1-202-555-0117", department: "Finance", designation: "Payroll Analyst", status: "active" },
  { name: "Alexis Ward", email: "alexis.ward@workforce-seed.example.test", phone: "+1-202-555-0118", department: "Sales", designation: "Account Executive", status: "active" },
  { name: "Harper Scott", email: "harper.scott@workforce-seed.example.test", phone: "+1-202-555-0119", department: "Sales", designation: "Sales Operations Analyst", status: "active" },
  { name: "Kendall Price", email: "kendall.price@workforce-seed.example.test", phone: "+1-202-555-0120", department: "Sales", designation: "Business Development Representative", status: "active" },
  { name: "Sage Cooper", email: "sage.cooper@workforce-seed.example.test", phone: "+1-202-555-0121", department: "Sales", designation: "Regional Sales Lead", status: "active" },
  { name: "Charlie Brooks", email: "charlie.brooks@workforce-seed.example.test", phone: "+1-202-555-0122", department: "Operations", designation: "Operations Coordinator", status: "active" },
  { name: "Robin Bailey", email: "robin.bailey@workforce-seed.example.test", phone: "+1-202-555-0123", department: "Operations", designation: "Process Analyst", status: "active" },
  { name: "Micah Hughes", email: "micah.hughes@workforce-seed.example.test", phone: "+1-202-555-0124", department: "Operations", designation: "Facilities Specialist", status: "active" },
  { name: "Elliot Perry", email: "elliot.perry@workforce-seed.example.test", phone: "+1-202-555-0125", department: "Operations", designation: "Operations Manager", status: "active" },
];

const taskContent: Array<Pick<TaskSeed, "title" | "description" | "dueOffsetDays">> = [
  { title: "Review onboarding checklist", description: "Review the new-hire onboarding checklist and flag steps that need clearer ownership.", dueOffsetDays: -8 },
  { title: "Update customer onboarding guide", description: "Revise the customer onboarding guide with the latest handoff steps and support contacts.", dueOffsetDays: -4 },
  { title: "Prepare sprint planning notes", description: "Collect open engineering items, dependencies, and estimates for the next sprint planning session.", dueOffsetDays: -2 },
  { title: "Reconcile monthly expense reports", description: "Check submitted expense reports against receipts and note items that need follow-up.", dueOffsetDays: -1 },
  { title: "Refresh employee directory", description: "Confirm department, role, and contact details in the internal employee directory.", dueOffsetDays: 0 },
  { title: "Draft quarterly campaign brief", description: "Outline the audience, message, channels, and success measures for the upcoming campaign.", dueOffsetDays: 0 },
  { title: "Audit access permissions", description: "Review team access to shared tools and document any permissions that should change.", dueOffsetDays: 1 },
  { title: "Validate payroll changes", description: "Verify approved payroll updates and record any unresolved employee questions.", dueOffsetDays: 2 },
  { title: "Publish product release notes", description: "Gather confirmed product changes and prepare concise release notes for customers.", dueOffsetDays: 3 },
  { title: "Schedule candidate interviews", description: "Coordinate interview availability with the hiring panel and shortlisted candidates.", dueOffsetDays: 5 },
  { title: "Review sales pipeline", description: "Check opportunity stages, next steps, and close dates with the account team.", dueOffsetDays: 7 },
  { title: "Document support escalation flow", description: "Map escalation owners and response expectations for common customer support issues.", dueOffsetDays: 10 },
  { title: "Test employee search filters", description: "Check employee search by name, department, and status and log reproducible issues.", dueOffsetDays: -7 },
  { title: "Prepare budget variance summary", description: "Compare current spend with the approved budget and summarize material variances.", dueOffsetDays: -3 },
  { title: "Organize team knowledge base", description: "Group frequently used team documents and identify outdated or duplicated guidance.", dueOffsetDays: -1 },
  { title: "Create social content calendar", description: "Plan draft topics and publishing dates for the next set of social media posts.", dueOffsetDays: 0 },
  { title: "Check office supply inventory", description: "Count common office supplies and prepare a restock list for the operations team.", dueOffsetDays: 0 },
  { title: "Review quality assurance findings", description: "Triage recent QA findings and assign a next step for each confirmed issue.", dueOffsetDays: 1 },
  { title: "Update territory account notes", description: "Refresh account notes with recent customer conversations and agreed follow-up actions.", dueOffsetDays: 2 },
  { title: "Plan manager training session", description: "Prepare a practical agenda for the next manager training session on feedback conversations.", dueOffsetDays: 4 },
  { title: "Verify invoice approval queue", description: "Review pending invoices and route items to the correct budget approver.", dueOffsetDays: 6 },
  { title: "Map employee referral process", description: "Document how referrals are submitted, reviewed, and acknowledged by the recruiting team.", dueOffsetDays: 8 },
  { title: "Refresh campaign performance dashboard", description: "Confirm campaign metrics and update the reporting notes for the marketing review.", dueOffsetDays: 12 },
  { title: "Review vendor renewal dates", description: "List upcoming vendor renewals and gather owners' recommendations before decisions are due.", dueOffsetDays: 15 },
  { title: "Improve task handoff template", description: "Update the team task handoff template to include context, owner, and acceptance details.", dueOffsetDays: -6 },
  { title: "Reconcile sales commission inputs", description: "Compare commission inputs with approved sales records and report missing information.", dueOffsetDays: -2 },
  { title: "Prepare new starter equipment", description: "Confirm equipment requests and coordinate delivery for employees joining this month.", dueOffsetDays: -1 },
  { title: "Review data retention guidance", description: "Check the internal data retention guidance for outdated team references and unclear steps.", dueOffsetDays: 0 },
  { title: "Analyze support request themes", description: "Group recent support requests into themes and share opportunities for process improvement.", dueOffsetDays: 0 },
  { title: "Coordinate cross-team planning", description: "Collect priorities and dependencies from partner teams ahead of the monthly planning meeting.", dueOffsetDays: 3 },
  { title: "Update department contact sheet", description: "Confirm the current department points of contact and update the internal contact sheet.", dueOffsetDays: 5 },
  { title: "Review accessibility feedback", description: "Summarize recent accessibility feedback and identify actionable improvements for the product team.", dueOffsetDays: 7 },
  { title: "Prepare quarterly hiring forecast", description: "Gather team hiring needs and prepare a forecast for discussion with people operations.", dueOffsetDays: 9 },
  { title: "Close completed vendor requests", description: "Confirm resolved vendor requests have notes, owners, and supporting documents recorded.", dueOffsetDays: 11 },
  { title: "Standardize project status updates", description: "Draft a concise shared format for project updates, risks, and decisions.", dueOffsetDays: 14 },
  { title: "Review internal event logistics", description: "Check attendee needs, room setup, and schedule details for the upcoming team event.", dueOffsetDays: 18 },
  { title: "Document recurring finance tasks", description: "Record owners and timing for recurring finance tasks to make coverage easier.", dueOffsetDays: null },
  { title: "Collect employee pulse survey themes", description: "Group anonymized survey feedback into themes for the next people operations review.", dueOffsetDays: null },
  { title: "Inventory shared design assets", description: "Review shared design assets and list outdated files that need owner confirmation.", dueOffsetDays: null },
  { title: "Plan facilities maintenance window", description: "Gather availability and maintenance requirements for the next facilities service window.", dueOffsetDays: null },
];

const statuses: TaskStatus[] = [
  ...Array<TaskStatus>(12).fill("todo"),
  ...Array<TaskStatus>(16).fill("in-progress"),
  ...Array<TaskStatus>(12).fill("completed"),
];
const priorities: TaskPriority[] = [
  ...Array<TaskPriority>(12).fill("low"),
  ...Array<TaskPriority>(18).fill("medium"),
  ...Array<TaskPriority>(10).fill("high"),
];

const taskSeeds: TaskSeed[] = taskContent.map((task, index) => ({
  ...task,
  status: statuses[index],
  priority: priorities[index],
}));

const deterministicObjectId = (kind: "employee" | "task", index: number): Types.ObjectId => {
  const value = createHash("sha256")
    .update(`${SEED_KEY}:${kind}:${index}`)
    .digest("hex")
    .slice(0, 24);
  return new Types.ObjectId(value);
};

const assertSeedEnvironment = (): { environment: "development" | "test"; databaseName: string } => {
  const environment = process.env.NODE_ENV;
  if (environment !== "development" && environment !== "test") {
    throw new Error(
      `Refusing to seed: NODE_ENV must be explicitly set to development or test (received ${environment ?? "unset"}).`,
    );
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) throw new Error("Refusing to seed: MONGODB_URI is not configured.");

  let parsedUri: URL;
  try {
    parsedUri = new URL(mongoUri);
  } catch {
    throw new Error("Refusing to seed: MONGODB_URI is not a valid MongoDB URI.");
  }

  if (parsedUri.protocol !== "mongodb:" && parsedUri.protocol !== "mongodb+srv:") {
    throw new Error("Refusing to seed: MONGODB_URI must use mongodb:// or mongodb+srv://.");
  }

  const databaseName = decodeURIComponent(parsedUri.pathname.replace(/^\//, "").split("/")[0] ?? "");
  if (!databaseName) throw new Error("Refusing to seed: MONGODB_URI must name a database explicitly.");
  if (/(^|[-_])(prod|production|live|staging)([-_]|$)/i.test(databaseName)) {
    throw new Error(`Refusing to seed database "${databaseName}": the database name is production-like.`);
  }
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(parsedUri.hostname.toLowerCase());
  if (!localHost && !/(^|[-_])(dev|development|test)([-_]|$)/i.test(databaseName)) {
    throw new Error("Refusing to seed a remote database unless its name explicitly identifies it as development or test.");
  }

  return { environment, databaseName };
};

const sameEmployee = (actual: Record<string, unknown>, expected: EmployeeSeed): boolean =>
  actual.name === expected.name &&
  actual.email === expected.email &&
  actual.phone === expected.phone &&
  actual.department === expected.department &&
  actual.designation === expected.designation &&
  actual.status === expected.status;

const sameTask = (actual: Record<string, unknown>, expected: TaskSeed, employeeId: Types.ObjectId, dueDate: Date | undefined): boolean => {
  const actualDueDate = actual.dueDate instanceof Date ? actual.dueDate.getTime() : undefined;
  return (
    actual.title === expected.title &&
    actual.description === expected.description &&
    actual.status === expected.status &&
    actual.priority === expected.priority &&
    String(actual.employeeId) === employeeId.toString() &&
    actualDueDate === dueDate?.getTime()
  );
};

const runSeed = async (): Promise<void> => {
  const { environment, databaseName } = assertSeedEnvironment();
  console.log(`Seed target verified: NODE_ENV=${environment}, database=${databaseName}`);
  console.log("No existing records will be deleted or updated.");

  await connectDatabase();
  const database = mongoose.connection.db;
  if (!database) throw new Error("MongoDB connection did not expose a database handle.");

  const seedRuns = database.collection("workforce_seed_runs");
  let marker = await seedRuns.findOne({ _id: SEED_MARKER_ID });
  if (marker?.state === "complete") {
    console.log("This deterministic seed set is already complete; no records were changed.");
    return;
  }

  if (!marker) {
    try {
      const seedDate = new Date().toISOString().slice(0, 10);
      await seedRuns.insertOne({
        _id: SEED_MARKER_ID,
        seedKey: SEED_KEY,
        state: "in-progress",
        startedAt: new Date(),
        seedDate,
        expectedEmployees: employeeSeeds.length,
        expectedTasks: taskSeeds.length,
      });
      marker = await seedRuns.findOne({ _id: SEED_MARKER_ID });
    } catch (error) {
      if (!(error instanceof Error) || !("code" in error) || error.code !== 11000) throw error;
      console.log("A matching seed run was started concurrently; checking deterministic records.");
      marker = await seedRuns.findOne({ _id: SEED_MARKER_ID });
    }
  }

  const employeeIds = employeeSeeds.map((_employee, index) => deterministicObjectId("employee", index));
  const existingEmployees = await Employee.find({ _id: { $in: employeeIds } }).lean();
  const existingEmployeesById = new Map(existingEmployees.map((employee) => [String(employee._id), employee]));
  for (const [index, employee] of employeeSeeds.entries()) {
    const existing = existingEmployeesById.get(employeeIds[index].toString());
    if (existing && !sameEmployee(existing as unknown as Record<string, unknown>, employee)) {
      throw new Error(`Refusing to overwrite employee ${employeeIds[index].toString()}; its contents differ from this seed.`);
    }
  }

  const missingEmailOwners = await Employee.find({ email: { $in: employeeSeeds.map(({ email }) => email) } })
    .select({ _id: 1, email: 1 })
    .lean();
  const expectedEmployeeIdsByEmail = new Map(employeeSeeds.map((employee, index) => [employee.email, employeeIds[index].toString()]));
  const conflictingEmployee = missingEmailOwners.find(
    (employee) => expectedEmployeeIdsByEmail.get(employee.email) !== String(employee._id),
  );
  if (conflictingEmployee) {
    throw new Error(`Refusing to duplicate or overwrite existing employee email ${conflictingEmployee.email}.`);
  }

  const seedTitles = taskSeeds.map(({ title }) => title);
  const existingSeedTitles = await Task.find({ title: { $in: seedTitles } }).select({ _id: 1, title: 1 }).lean();
  const deterministicTaskIds = taskSeeds.map((_task, index) => deterministicObjectId("task", index));
  const expectedTaskIdsByTitle = new Map(taskSeeds.map((task, index) => [task.title, deterministicTaskIds[index].toString()]));
  const conflictingTask = existingSeedTitles.find(
    (task) => expectedTaskIdsByTitle.get(task.title) !== String(task._id),
  );
  if (conflictingTask) {
    throw new Error(`Refusing to add duplicate task title "${conflictingTask.title}" from an existing business record.`);
  }

  const missingEmployees = employeeSeeds.flatMap((employee, index) =>
    existingEmployeesById.has(employeeIds[index].toString()) ? [] : [{ _id: employeeIds[index], ...employee }],
  );
  if (missingEmployees.length) {
    await Employee.insertMany(missingEmployees, { ordered: true });
    console.log(`Inserted ${missingEmployees.length} employees.`);
  } else {
    console.log("All 25 deterministic employees already exist; preserving them.");
  }

  const seededEmployees = await Employee.find({ _id: { $in: employeeIds } }).lean();
  if (seededEmployees.length !== employeeSeeds.length) {
    throw new Error(`Expected ${employeeSeeds.length} seeded employees but found ${seededEmployees.length}.`);
  }
  const seededEmployeeById = new Map(seededEmployees.map((employee) => [String(employee._id), employee]));
  const employeeIdsInDatabase = employeeIds.map((id) => {
    const employee = seededEmployeeById.get(id.toString());
    if (!employee) throw new Error(`Missing seeded employee ${id.toString()}.`);
    return employee._id;
  });

  const seedDate = marker?.seedDate;
  if (typeof seedDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(seedDate)) {
    throw new Error("The seed marker has no valid start date; refusing to create tasks with an unstable date range.");
  }
  const today = new Date(`${seedDate}T00:00:00.000Z`);
  const taskIds = deterministicTaskIds;
  const expectedTasks = taskSeeds.map((task, index) => {
    const employeeId = employeeIdsInDatabase[(index * 7) % employeeIdsInDatabase.length];
    const dueDate = task.dueOffsetDays === null
      ? undefined
      : new Date(today.getTime() + task.dueOffsetDays * 24 * 60 * 60 * 1000);
    const { dueOffsetDays: _dueOffsetDays, ...taskFields } = task;
    return { _id: taskIds[index], ...taskFields, employeeId, ...(dueDate ? { dueDate } : {}) };
  });

  const existingTasks = await Task.find({ _id: { $in: taskIds } }).lean();
  const existingTasksById = new Map(existingTasks.map((task) => [String(task._id), task]));
  for (const [index, expected] of expectedTasks.entries()) {
    const existing = existingTasksById.get(taskIds[index].toString());
    if (existing && !sameTask(existing as unknown as Record<string, unknown>, taskSeeds[index], expected.employeeId, expected.dueDate)) {
      throw new Error(`Refusing to overwrite task ${taskIds[index].toString()}; its contents differ from this seed.`);
    }
  }

  const missingTasks = expectedTasks.filter((_task, index) => !existingTasksById.has(taskIds[index].toString()));
  if (missingTasks.length) {
    await Task.insertMany(missingTasks, { ordered: true });
    console.log(`Inserted ${missingTasks.length} tasks.`);
  } else {
    console.log("All 40 deterministic tasks already exist; preserving them.");
  }

  const taskCount = await Task.countDocuments({ _id: { $in: taskIds } });
  if (taskCount !== taskSeeds.length) {
    throw new Error(`Expected ${taskSeeds.length} seeded tasks but found ${taskCount}.`);
  }

  const insertedEmployees = await Employee.find({ _id: { $in: employeeIds } }).select({ email: 1 }).lean();
  if (new Set(insertedEmployees.map(({ email }) => email)).size !== employeeSeeds.length) {
    throw new Error("Seeded employee emails are not unique.");
  }
  const insertedTasks = await Task.find({ _id: { $in: taskIds } }).lean();
  const statusCounts: Record<TaskStatus, number> = { todo: 0, "in-progress": 0, completed: 0 };
  const priorityCounts: Record<TaskPriority, number> = { low: 0, medium: 0, high: 0 };
  const employeeIdSet = new Set(employeeIds.map(String));
  const assignedEmployeeIds = new Set<string>();
  let overdueCount = 0;
  let dueTodayCount = 0;
  let futureDueCount = 0;
  let noDueDateCount = 0;
  for (const task of insertedTasks) {
    statusCounts[task.status] += 1;
    priorityCounts[task.priority] += 1;
    const employeeId = String(task.employeeId);
    if (!employeeIdSet.has(employeeId)) throw new Error(`Task ${task._id.toString()} references an employee outside this seed set.`);
    assignedEmployeeIds.add(employeeId);
    if (!task.dueDate) noDueDateCount += 1;
    if (task.status !== "completed" && task.dueDate) {
      const dueDay = new Date(task.dueDate);
      dueDay.setUTCHours(0, 0, 0, 0);
      if (dueDay < today) overdueCount += 1;
      else if (dueDay.getTime() === today.getTime()) dueTodayCount += 1;
      else futureDueCount += 1;
    }
  }
  if (JSON.stringify(statusCounts) !== JSON.stringify({ todo: 12, "in-progress": 16, completed: 12 })) {
    throw new Error(`Unexpected task status distribution: ${JSON.stringify(statusCounts)}.`);
  }
  if (JSON.stringify(priorityCounts) !== JSON.stringify({ low: 12, medium: 18, high: 10 })) {
    throw new Error(`Unexpected task priority distribution: ${JSON.stringify(priorityCounts)}.`);
  }
  if (assignedEmployeeIds.size !== employeeSeeds.length || !overdueCount || !dueTodayCount || !futureDueCount || !noDueDateCount) {
    throw new Error("Task assignments or due dates do not meet the seed distribution requirements.");
  }
  console.log(`Verified assignments across ${assignedEmployeeIds.size} employees; active tasks include overdue (${overdueCount}), due today (${dueTodayCount}), future (${futureDueCount}), and undated (${noDueDateCount}) dates.`);
  console.log(`Verified task statuses: ${JSON.stringify(statusCounts)}; priorities: ${JSON.stringify(priorityCounts)}.`);

  await seedRuns.updateOne(
    { _id: SEED_MARKER_ID },
    { $set: { state: "complete", completedAt: new Date(), employeeCount: employeeSeeds.length, taskCount } },
    { upsert: true },
  );
  console.log("Seed complete: 25 employees and 40 tasks inserted or safely resumed.");
};

runSeed()
  .catch((error: unknown) => {
    console.error("Workforce seed failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log("MongoDB disconnected.");
    }
  });
