import Task, { type ITask } from "../models/task.model";
import mongoose, { type QueryFilter } from "mongoose";
import Employee from "../models/employee.model";
import type { CreateTaskDto, UpdateTaskDto } from "../dtos/task.dto";
import { AppError } from "../utils/appError";

export type TaskSortField =
  | "createdAt"
  | "updatedAt"
  | "title"
  | "status"
  | "priority"
  | "dueDate";

type SortOrder = "asc" | "desc";

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const createTask = async (taskData: CreateTaskDto) => {
  const employeeExists = await Employee.exists({ _id: taskData.employeeId });
  if (!employeeExists) {
    throw new AppError("Employee not found", 404);
  }

  const task = await Task.create({
    ...taskData,
    employeeId: new mongoose.Types.ObjectId(taskData.employeeId),
    dueDate: taskData.dueDate ? new Date(taskData.dueDate) : undefined,
  });
  return task;
};

export const getAllTasks = async (
  page = 1,
  limit = 10,
  search?: string,
  status?: ITask["status"],
  priority?: ITask["priority"],
  sortBy: TaskSortField = "createdAt",
  sortOrder: SortOrder = "desc",
  employeeId?: string,
) => {
  const skip = (page - 1) * limit;
  const filter: QueryFilter<ITask> = {};

  if (status) {
    filter.status = status;
  }
  if (priority) {
    filter.priority = priority;
  }
  if (employeeId) {
    filter.employeeId = new mongoose.Types.ObjectId(employeeId);
  }
  if (search) {
    const searchRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: searchRegex }, { description: searchRegex }];
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate("employeeId", "name email department")
      .sort({ [sortBy]: sortOrder === "asc" ? 1 : -1, _id: 1 })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    tasks,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getTaskById = async (taskId: string) => {
  const task = await Task.findById(taskId).populate(
    "employeeId",
    "name email department",
  );
  if (!task) {
    throw new AppError("Task not found", 404);
  }
  return task;
};

export const updateTask = async (
  taskId: string,
  taskData: Partial<UpdateTaskDto>,
) => {
  if (taskData.employeeId) {
    const employeeExists = await Employee.exists({
      _id: taskData.employeeId,
    });

    if (!employeeExists) {
      throw new AppError("Employee not found", 404);
    }
  }

  const updateData = {
    ...taskData,
    ...(taskData.employeeId && {
      employeeId: new mongoose.Types.ObjectId(taskData.employeeId),
    }),
    ...(taskData.dueDate !== undefined && {
      dueDate: taskData.dueDate ? new Date(taskData.dueDate) : null,
    }),
  };
  const task = await Task.findByIdAndUpdate(taskId, updateData, {
    new: true,
    runValidators: true,
  }).populate("employeeId", "name email department");
  if (!task) {
    throw new AppError("Task not found", 404);
  }
  return task;
};

export const deleteTask = async (taskId: string) => {
  const task = await Task.findByIdAndDelete(taskId);
  if (!task) {
    throw new AppError("Task not found", 404);
  }
  return task;
};

export default {
  createTask,
  getAllTasks,
  getTaskById,
  updateTask,
  deleteTask,
};
