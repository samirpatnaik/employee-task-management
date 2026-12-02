import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';

import * as TaskModel from '../models/task.model';
import { environment } from '../../../../environments/environment';

type TaskSortField =
  | 'createdAt'
  | 'updatedAt'
  | 'title'
  | 'status'
  | 'priority'
  | 'dueDate';
type TaskSortOrder = 'asc' | 'desc';

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiBaseUrl}/tasks`;

  getAllTasks(
    page = 1,
    limit = 10,
    search?: string,
    status?: TaskModel.taskStatus,
    priority?: TaskModel.taskPriority,
    sortBy: TaskSortField = 'createdAt',
    sortOrder: TaskSortOrder = 'desc',
    employeeId?: string,
  ) {
    let params = new HttpParams()
      .set('page', page)
      .set('limit', limit)
      .set('sortBy', sortBy)
      .set('sortOrder', sortOrder);

    if (search) params = params.set('search', search);
    if (status) params = params.set('status', status);
    if (priority) params = params.set('priority', priority);
    if (employeeId) params = params.set('employeeId', employeeId);

    return this.http.get<TaskModel.TaskListResponse>(this.apiUrl, { params });
  }

  getTaskById(taskId: string) {
    return this.http.get<TaskModel.TaskDetailResponse>(`${this.apiUrl}/${taskId}`);
  }

  createTask(taskData: TaskModel.CreateTaskDto) {
    return this.http.post<TaskModel.TaskDetailResponse>(this.apiUrl, taskData);
  }

  updateTask(taskId: string, taskData: TaskModel.UpdateTaskDto) {
    return this.http.patch<TaskModel.TaskDetailResponse>(`${this.apiUrl}/${taskId}`, taskData);
  }

  deleteTask(taskId: string) {
    return this.http.delete<TaskModel.TaskDeleteResponse>(`${this.apiUrl}/${taskId}`);
  }
}
