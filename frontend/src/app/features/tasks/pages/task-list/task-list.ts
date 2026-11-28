import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TaskService } from '../../services/task.service';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Task,
  taskPriority,
  taskStatus,
  TaskSortField,
  TaskSortOrder,
} from '../../models/task.model';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

@Component({
  imports: [],
  selector: 'app-task-list',
  styleUrl: './task-list.scss',
  templateUrl: './task-list.html',
})
export class TaskList implements OnInit {
  private taskService = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchChanges = new Subject<string>();
  readonly tasks = signal<Task[]>([]);
  readonly error = signal<string | null>(null);
  readonly isLoading = signal<boolean>(true);
  readonly deletingTaskId = signal<string | null>(null);
  readonly deleteError = signal<string | null>(null);
  readonly pagination = signal({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  readonly searchTerm = signal<string>('');
  readonly selectedStatus = signal<taskStatus | ''>('');
  readonly selectedPriority = signal<taskPriority | ''>('');
  readonly sortBy = signal<TaskSortField>('createdAt');
  readonly sortOrder = signal<TaskSortOrder>('desc');
  readonly deleteSuccess = signal<string | null>(null);

  ngOnInit() {
    this.searchChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pagination.update((current) => ({
          ...current,
          page: 1,
        }));
        this.fetchTasks();
      });

    this.fetchTasks();
  }

  fetchTasks() {
    this.isLoading.set(true);
    this.error.set(null);
    this.taskService
      .getAllTasks(
        this.pagination().page,
        this.pagination().limit,
        this.searchTerm() || undefined,
        this.selectedStatus() || undefined,
        this.selectedPriority() || undefined,
        this.sortBy(),
        this.sortOrder(),
      )
      .subscribe({
        next: (response) => {
          this.tasks.set(response.data.tasks);
          this.pagination.set(response.data.pagination);
          this.isLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.error.set(error.error?.message ?? 'An error occurred while fetching tasks.');
          this.isLoading.set(false);
        },
      });
  }

  onSearchChange(value: string) {
    this.searchTerm.set(value);
    this.searchChanges.next(value);
  }

  onStatusChange(value: taskStatus | '') {
    this.selectedStatus.set(value);

    this.pagination.update((current) => ({
      ...current,
      page: 1,
    }));

    this.fetchTasks();
  }

  onPriorityChange(value: taskPriority | '') {
    this.selectedPriority.set(value);

    this.pagination.update((current) => ({
      ...current,
      page: 1,
    }));

    this.fetchTasks();
  }

  onSortChange(value: TaskSortField) {
    this.sortBy.set(value);

    this.pagination.update((current) => ({
      ...current,
      page: 1,
    }));

    this.fetchTasks();
  }

  toggleSortOrder() {
    this.sortOrder.update((current) => (current === 'asc' ? 'desc' : 'asc'));

    this.pagination.update((current) => ({
      ...current,
      page: 1,
    }));

    this.fetchTasks();
  }

  previousPage() {
    if (this.pagination().page <= 1) {
      return;
    }

    this.pagination.update((current) => ({
      ...current,
      page: current.page - 1,
    }));

    this.fetchTasks();
  }

  nextPage() {
    if (this.pagination().page >= this.pagination().totalPages) {
      return;
    }

    this.pagination.update((current) => ({
      ...current,
      page: current.page + 1,
    }));

    this.fetchTasks();
  }

  deleteTask(taskId: string) {
    if (this.deletingTaskId()) {
      return;
    }
    if (!confirm('Are you sure you want to delete this task?')) {
      return;
    }

    this.deletingTaskId.set(taskId);
    this.deleteError.set(null);
    this.deleteSuccess.set(null);
    this.taskService.deleteTask(taskId).subscribe({
      next: () => {
        const remainingTasks = this.tasks().filter((task) => task._id !== taskId);

        const currentPagination = this.pagination();
        const updatedTotal = Math.max(0, currentPagination.total - 1);
        const updatedTotalPages = Math.ceil(updatedTotal / currentPagination.limit);

        this.tasks.set(remainingTasks);

        this.pagination.update((current) => ({
          ...current,
          total: updatedTotal,
          totalPages: updatedTotalPages,
          page: remainingTasks.length === 0 && current.page > 1 ? current.page - 1 : current.page,
        }));

        this.deletingTaskId.set(null);
        this.deleteSuccess.set('Task deleted successfully.');
        // Fetch the previous page if the current page became empty.
        if (remainingTasks.length === 0 && currentPagination.page > 1) {
          this.fetchTasks();
        }
      },
      error: (error: HttpErrorResponse) => {
        this.deleteError.set(error.error?.message ?? 'An error occurred while deleting the task.');
        this.deletingTaskId.set(null);
      },
    });
  }
}
