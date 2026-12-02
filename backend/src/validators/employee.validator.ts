import z from "zod";

const employeeName = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters long")
  .max(100, "Name must be at most 100 characters long");
const employeeEmail = z.string().trim().email("Invalid email address");
const employeeDepartment = z.string().trim().min(2, "Department must be at least 2 non-whitespace characters long");
const employeeDesignation = z.string().trim().min(2, "Designation must be at least 2 non-whitespace characters long");

export const createEmployeeSchema = z.strictObject({
  name: employeeName,
  email: employeeEmail,
  phone: z.string().trim().optional(),
  department: employeeDepartment,
  designation: employeeDesignation,
});

export const updateEmployeeSchema = z
  .strictObject({
    name: employeeName.optional(),
    email: employeeEmail.optional(),
    phone: z.string().trim().optional(),
    department: employeeDepartment.optional(),
    designation: employeeDesignation.optional(),
    status: z.enum(["active", "inactive"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });
