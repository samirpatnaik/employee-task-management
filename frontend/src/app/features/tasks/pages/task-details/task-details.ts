import { Component, DestroyRef, inject, signal } from '@angular/core';
import { AsyncPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, map, of, shareReplay, startWith, switchMap } from 'rxjs';
import { TaskService } from '../../services/task.service';
import { ConfirmationDialog } from '../../../../shared/components/confirmation-dialog/confirmation-dialog';
import { EmployeeService } from '../../../employees/services/employee.service';
import { Task, taskPriority, taskStatus } from '../../models/task.model';

@Component({
  imports: [AsyncPipe, DatePipe, RouterLink, ConfirmationDialog],
  selector: 'app-task-details',
  templateUrl: './task-details.html',
})
export class TaskDetails {
  private readonly taskService = inject(TaskService);
  private readonly employeeService = inject(EmployeeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly retrySubject = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);

  readonly taskId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly deleting = signal(false);
  readonly notfound = signal(false);
  readonly deleteError = signal('');
  readonly deleteDialogOpen = signal(false);

  protected readonly task$ = this.route.paramMap.pipe(
    switchMap((params) => {
      const id = params.get('id');
      this.taskId.set(id);

      if (!id) {
        this.notfound.set(true);
        this.error.set('');
        this.loading.set(false);
        return EMPTY;
      }

      this.notfound.set(false);
      this.error.set('');
      this.loading.set(true);

      return this.retrySubject.pipe(
        startWith(undefined),
        switchMap(() => {
          this.loading.set(true);
          this.error.set('');
          return this.taskService.getTaskById(id).pipe(
            catchError((error: HttpErrorResponse) => {
              if (error.status === 404) {
                this.notfound.set(true);
                this.error.set('');
              } else {
                this.error.set(error.error?.message ?? 'Unable to load task details. Please try again.');
              }
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
      );
    }),
    takeUntilDestroyed(this.destroyRef),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  protected readonly assignedEmployee$ = this.task$.pipe(
    switchMap((response) => {
      const employeeId = response.data.employeeId?._id;
      if (!employeeId) return of({ loading: false, employee: null });
      return this.employeeService.getEmployeeById(employeeId).pipe(
        map((employeeResponse) => ({ loading: false, employee: employeeResponse.data })),
        startWith({ loading: true, employee: null }),
        catchError(() => of({ loading: false, employee: null })),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  retryTaskDetails() { this.retrySubject.next(); }

  onBackToList() { this.router.navigate(['/tasks']); }

  onEditTask() {
    const id = this.taskId();
    if (id) this.router.navigate(['/tasks', id, 'edit']);
  }

  onDeleteTask() {
    const id = this.taskId();
    if (!id || this.deleting()) return;
    this.deleteError.set('');
    this.deleteDialogOpen.set(true);
  }

  onCancelDelete() {
    if (this.deleting()) return;
    this.deleteDialogOpen.set(false);
  }

  onConfirmDelete() {
    const id = this.taskId();
    if (!id || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.taskService.deleteTask(id).pipe(
      finalize(() => this.deleting.set(false)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.deleteDialogOpen.set(false);
        this.router.navigate(['/tasks']);
      },
      error: (error) => this.deleteError.set(error?.error?.message ?? 'Unable to delete task. Please try again.'),
    });
  }

  protected initials(name: string | undefined): string {
    return (name ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || '?';
  }

  protected formatStatus(status: taskStatus): string {
    return status === 'todo' ? 'To Do' : status === 'in-progress' ? 'In Progress' : 'Completed';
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
}
