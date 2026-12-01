import Employee from "../models/employee.model";
import Task from "../models/task.model";

type TaskStatus = "todo" | "in-progress" | "completed";
type TaskPriority = "low" | "medium" | "high";

export interface DashboardRecentTask {
  _id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  employeeId: { _id: string; name: string; email: string; department: string } | null;
}

export interface DashboardSummary {
  employeeTotal: number;
  taskTotal: number;
  statusCounts: Record<TaskStatus, number>;
  priorityCounts: Record<TaskPriority, number>;
  overdueTaskCount: number;
  recentTasks: DashboardRecentTask[];
}

interface CountEntry<T extends string> {
  _id: T;
  count: number;
}

interface DashboardFacet {
  totals?: Array<{ total: number }>;
  byStatus?: CountEntry<TaskStatus>[];
  byPriority?: CountEntry<TaskPriority>[];
  overdue?: Array<{ total: number }>;
  recentTasks?: DashboardRecentTask[];
}

export const getDashboardSummary = async (): Promise<DashboardSummary> => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [employeeTotal, facetResult] = await Promise.all([
    Employee.countDocuments(),
    Task.aggregate<DashboardFacet>([
      {
        $facet: {
          totals: [{ $count: "total" }],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          byPriority: [{ $group: { _id: "$priority", count: { $sum: 1 } } }],
          overdue: [
            {
              $match: {
                dueDate: { $type: "date", $lt: today },
                status: { $ne: "completed" },
              },
            },
            { $count: "total" },
          ],
          recentTasks: [
            { $sort: { updatedAt: -1, _id: -1 } },
            { $limit: 5 },
            {
              $lookup: {
                from: Employee.collection.name,
                localField: "employeeId",
                foreignField: "_id",
                as: "assignedEmployee",
              },
            },
            { $unwind: { path: "$assignedEmployee", preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 1,
                title: 1,
                status: 1,
                priority: 1,
                dueDate: 1,
                createdAt: 1,
                updatedAt: 1,
                employeeId: {
                  $cond: [
                    { $ifNull: ["$assignedEmployee._id", false] },
                    {
                      _id: "$assignedEmployee._id",
                      name: "$assignedEmployee.name",
                      email: "$assignedEmployee.email",
                      department: "$assignedEmployee.department",
                    },
                    null,
                  ],
                },
              },
            },
          ],
        },
      },
    ]),
  ]);

  const facet = facetResult[0] ?? {};
  const statusCounts: Record<TaskStatus, number> = { todo: 0, "in-progress": 0, completed: 0 };
  const priorityCounts: Record<TaskPriority, number> = { low: 0, medium: 0, high: 0 };
  for (const row of facet.byStatus ?? []) statusCounts[row._id] = row.count;
  for (const row of facet.byPriority ?? []) priorityCounts[row._id] = row.count;

  return {
    employeeTotal,
    taskTotal: facet.totals?.[0]?.total ?? 0,
    statusCounts,
    priorityCounts,
    overdueTaskCount: facet.overdue?.[0]?.total ?? 0,
    recentTasks: facet.recentTasks ?? [],
  };
};
