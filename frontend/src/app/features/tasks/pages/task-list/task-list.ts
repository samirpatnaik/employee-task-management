import { AsyncPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  finalize,
  map,
  merge,
  of,
  shareReplay,
  startWith,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { DashboardService } from '../../../dashboard/services/dashboard.service';
import { DashboardSummary } from '../../../dashboard/models/dashboard.model';
import { ConfirmationDialog } from '../../../../shared/components/confirmation-dialog/confirmation-dialog';
import { EmployeeService } from '../../../employees/services/employee.service';
import { Employee } from '../../../employees/models/employee.model';
import { Task, taskPriority, taskStatus, TaskSortField, TaskSortOrder } from '../../models/task.model';
import { TaskService } from '../../services/task.service';

@Component({
  imports: [AsyncPipe, DatePipe, RouterLink, ConfirmationDialog],
  selector: 'app-task-list',
  templateUrl: './task-list.html',
})
export class TaskList implements OnInit {
  private readonly taskService = inject(TaskService);
  private readonly employeeService = inject(EmployeeService);
  private readonly dashboardService = inject(DashboardService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshTasks$ = new Subject<void>();
  private readonly searchChanges$ = new Subject<string>();
  private readonly summaryRetry$ = new Subject<void>();

  protected readonly tasks = signal<Task[]>([]);
  protected readonly error = signal('');
  protected readonly isLoading = signal(true);
  protected readonly deletingTaskId = signal<string | null>(null);
  protected readonly taskToDelete = signal<Task | null>(null);
  protected readonly deleteError = signal('');
  protected readonly deleteSuccess = signal('');
  protected readonly pagination = signal({ page: 1, limit: 10, total: 0, totalPages: 0 });
  protected readonly searchTerm = signal('');
  protected readonly selectedStatus = signal<taskStatus | ''>('');
  protected readonly selectedPriority = signal<taskPriority | ''>('');
  protected readonly selectedEmployeeId = signal('');
  protected readonly employeeFilterError = signal('');
  protected readonly sortBy = signal<TaskSortField>('createdAt');
  protected readonly sortOrder = signal<TaskSortOrder>('desc');
  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly summaryLoading = signal(true);
  protected readonly summaryError = signal('');

  protected readonly employees$ = this.employeeService.getAllEmployees(1, 100).pipe(
    map((response) => response.data.employees),
    catchError((responseError: HttpErrorResponse) => {
      this.employeeFilterError.set(responseError.error?.message ?? 'Employee options could not be loaded.');
      return of([] as Employee[]);
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  ngOnInit(): void {
    this.refreshTaskSummary();
    merge(this.refreshTasks$.pipe(map(() => false)), this.searchChanges$.pipe(map(() => true)))
      .pipe(
        startWith(false),
        switchMap((debounceSearch) => {
          this.isLoading.set(true);
          this.error.set('');
          return debounceSearch
            ? timer(300).pipe(switchMap(() => this.loadTasks()))
            : this.loadTasks();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  protected onSearchChange(value: string): void {
    this.searchTerm.set(value);
    this.setPage(1);
    this.searchChanges$.next(value);
  }

  protected onSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.onSearchChange(event.target.value);
  }

  protected onStatusChange(value: taskStatus | ''): void {
    this.selectedStatus.set(value);
    this.refreshFromFirstPage();
  }

  protected onPriorityChange(value: taskPriority | ''): void {
    this.selectedPriority.set(value);
    this.refreshFromFirstPage();
  }

  protected onEmployeeChange(value: string): void {
    this.selectedEmployeeId.set(value);
    this.refreshFromFirstPage();
  }

  protected onSortChange(value: TaskSortField): void {
    this.sortBy.set(value);
    this.refreshFromFirstPage();
  }

  protected onStatusSelect(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const value = event.target.value;
    if (value === '' || value === 'todo' || value === 'in-progress' || value === 'completed') this.onStatusChange(value);
  }

  protected onPrioritySelect(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const value = event.target.value;
    if (value === '' || value === 'low' || value === 'medium' || value === 'high') this.onPriorityChange(value);
  }

  protected onEmployeeSelect(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.onEmployeeChange(event.target.value);
  }

  protected onSortSelect(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const value = event.target.value;
    if (value === 'createdAt' || value === 'updatedAt' || value === 'title' || value === 'status' || value === 'priority' || value === 'dueDate') {
      this.onSortChange(value);
    }
  }

  protected sortColumn(field: TaskSortField): void {
    if (this.sortBy() === field) {
      this.toggleSortOrder();
      return;
    }
    this.sortBy.set(field);
    this.sortOrder.set('asc');
    this.refreshFromFirstPage();
  }

  protected sortIndicator(field: TaskSortField): string {
    if (this.sortBy() !== field) return '↕';
    return this.sortOrder() === 'asc' ? '↑' : '↓';
  }

  protected toggleSortOrder(): void {
    this.sortOrder.update((current) => (current === 'asc' ? 'desc' : 'asc'));
    this.refreshFromFirstPage();
  }

  protected retryLoadingTasks(): void {
    this.refreshTasks$.next();
  }

  protected retrySummary(): void {
    this.summaryRetry$.next();
  }

  protected formatStatus(status: taskStatus): string {
    switch (status) {
      case 'todo': return 'To Do';
      case 'in-progress': return 'In Progress';
      case 'completed': return 'Completed';
    }
  }

  protected formatPriority(priority: taskPriority): string {
    return priority.charAt(0).toUpperCase() + priority.slice(1);
  }

  protected isOverdue(task: Task): boolean {
    if (!task.dueDate || task.status === 'completed') return false;
    const dueDate = new Date(task.dueDate);
    if (Number.isNaN(dueDate.getTime())) return false;
    dueDate.setUTCHours(0, 0, 0, 0);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return dueDate < today;
  }

  protected clearFilters(): void {
    this.searchTerm.set('');
    this.selectedStatus.set('');
    this.selectedPriority.set('');
    this.selectedEmployeeId.set('');
    this.refreshFromFirstPage();
  }

  protected previousPage(): void {
    if (this.pagination().page > 1) {
      this.setPage(this.pagination().page - 1);
      this.refreshTasks$.next();
    }
  }

  protected nextPage(): void {
    if (this.pagination().page < this.pagination().totalPages) {
      this.setPage(this.pagination().page + 1);
      this.refreshTasks$.next();
    }
  }

  protected onViewTask(taskId: string): void {
    void this.router.navigate(['/tasks', taskId]);
  }

  protected onAddTask(): void {
    void this.router.navigate(['/tasks/new']);
  }

  protected onEditTask(taskId: string): void {
    void this.router.navigate(['/tasks', taskId, 'edit']);
  }

  protected requestDeleteTask(task: Task): void {
    if (this.deletingTaskId() || this.taskToDelete()) return;
    this.deleteError.set('');
    this.taskToDelete.set(task);
  }

  protected cancelDelete(): void {
    if (this.deletingTaskId()) return;
    this.taskToDelete.set(null);
    this.deleteError.set('');
  }

  protected confirmDelete(): void {
    const task = this.taskToDelete();
    if (!task || this.deletingTaskId()) return;

    this.deletingTaskId.set(task._id);
    this.deleteError.set('');
    this.deleteSuccess.set('');
    this.taskService
      .deleteTask(task._id)
      .pipe(
        finalize(() => this.deletingTaskId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.taskToDelete.set(null);
          this.deleteSuccess.set('Task deleted successfully.');
          const total = Math.max(0, this.pagination().total - 1);
          const page = Math.max(
            1,
            Math.min(this.pagination().page, Math.ceil(total / this.pagination().limit) || 1),
          );
          this.pagination.update((current) => ({
            ...current,
            total,
            totalPages: Math.ceil(total / current.limit),
            page,
          }));
          this.refreshTasks$.next();
          this.summaryRetry$.next();
        },
        error: (responseError: HttpErrorResponse) => {
          this.deleteError.set(responseError.error?.message ?? 'Unable to delete task. Please try again.');
        },
      });
  }

  protected formatRecordRange(): string {
    const { page, limit, total } = this.pagination();
    if (!total) return 'No tasks';
    return `Showing ${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total}`;
  }

  private refreshFromFirstPage(): void {
    this.setPage(1);
    this.refreshTasks$.next();
  }

  private setPage(page: number): void {
    this.pagination.update((current) => ({ ...current, page }));
  }

  private loadTasks() {
    return this.taskService
      .getAllTasks(
        this.pagination().page,
        this.pagination().limit,
        this.searchTerm().trim() || undefined,
        this.selectedStatus() || undefined,
        this.selectedPriority() || undefined,
        this.sortBy(),
        this.sortOrder(),
        this.selectedEmployeeId() || undefined,
      )
      .pipe(
        tap((response) => {
          this.tasks.set(response.data.tasks);
          this.pagination.set(response.data.pagination);
        }),
        catchError((responseError: HttpErrorResponse) => {
          this.error.set(responseError.error?.message ?? 'Unable to load tasks. Please try again.');
          this.tasks.set([]);
          return EMPTY;
        }),
        finalize(() => this.isLoading.set(false)),
      );
  }

  private refreshTaskSummary(): void {
    this.summaryRetry$
      .pipe(
        startWith(void 0),
        switchMap(() => {
          this.summaryLoading.set(true);
          this.summaryError.set('');
          return this.dashboardService.getSummary().pipe(
            tap((response) => this.summary.set(response.data)),
            catchError((responseError: HttpErrorResponse) => {
              this.summaryError.set(responseError.error?.message ?? 'Task summary could not be loaded.');
              return EMPTY;
            }),
            finalize(() => this.summaryLoading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }
}
