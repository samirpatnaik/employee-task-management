import Employee, { type IEmployee } from "../models/employee.model";
import Task from "../models/task.model";
import { CreateEmployeeDto, UpdateEmployeeDto } from "../dtos/employee.dto";
import { AppError } from "../utils/appError";
import type { QueryFilter } from "mongoose";

export const createEmployee = async (employeeData: CreateEmployeeDto) => {
  const employee = new Employee(employeeData);
  return await employee.save();
};

export const getAllEmployees = async (
  page: number,
  limit: number,
  search?: string,
  status?: "active" | "inactive",
  department?: string,
  sortBy: "name" | "email" | "department" | "designation" | "status" | "createdAt" = "createdAt",
  sortOrder: "asc" | "desc" = "desc",
) => {
  const skip = (page - 1) * limit;

  const filter: QueryFilter<IEmployee> = {};
  if (status) {
    filter.status = status;
  }
  if (department) {
    filter.department = department;
  }
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escapedSearch, $options: "i" } },
      { email: { $regex: escapedSearch, $options: "i" } },
      { department: { $regex: escapedSearch, $options: "i" } },
      { designation: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  const employees = await Employee.find(filter)
    .sort({ [sortBy]: sortOrder === "asc" ? 1 : -1, _id: 1 })
    .skip(skip)
    .limit(limit);

  const total = await Employee.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);

  return {
    employees,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
};

export const getEmployeeById = async (id: string) => {
  return await Employee.findById(id);
};

export const getEmployeeDepartments = async () => {
  return await Employee.distinct("department").then((departments) =>
    departments.filter((department): department is string => typeof department === "string" && !!department.trim()).sort((a, b) => a.localeCompare(b)),
  );
};

export const updateEmployee = async (
  id: string,
  updateData: UpdateEmployeeDto,
) => {
  return await Employee.findByIdAndUpdate(id, updateData, {
    new: true,
    runValidators: true,
  });
};

export const deleteEmployee = async (id: string) => {
  const employeeExists = await Employee.exists({ _id: id });
  if (!employeeExists) return null;

  const hasAssignedTasks = await Task.exists({ employeeId: id });
  if (hasAssignedTasks) {
    throw new AppError(
      "Employee cannot be deleted while assigned tasks exist. Reassign the tasks first.",
      409,
    );
  }

  return await Employee.findByIdAndDelete(id);
};
