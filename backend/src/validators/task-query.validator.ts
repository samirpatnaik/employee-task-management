import { z } from "zod";

export const taskQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
  status: z.enum(["todo", "in-progress", "completed"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  employeeId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  sortBy: z
    .enum(["createdAt", "updatedAt", "title", "status", "priority", "dueDate"])
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
