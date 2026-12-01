export type DashboardTaskStatus = 'todo' | 'in-progress' | 'completed';
export type DashboardTaskPriority = 'low' | 'medium' | 'high';

export interface DashboardTaskEmployee {
  _id: string;
  name: string;
  email: string;
  department: string;
}

export interface DashboardRecentTask {
  _id: string;
  title: string;
  status: DashboardTaskStatus;
  priority: DashboardTaskPriority;
  dueDate?: string | null;
  createdAt: string;
  updatedAt: string;
  employeeId: DashboardTaskEmployee | null;
}

export interface DashboardSummary {
  employeeTotal: number;
  taskTotal: number;
  statusCounts: Record<DashboardTaskStatus, number>;
  priorityCounts: Record<DashboardTaskPriority, number>;
  overdueTaskCount: number;
  recentTasks: DashboardRecentTask[];
}

export interface DashboardSummaryResponse {
  success: boolean;
  message: string;
  data: DashboardSummary;
}
