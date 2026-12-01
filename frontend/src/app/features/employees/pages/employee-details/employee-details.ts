import { AsyncPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  finalize,
  merge,
  of,
  skip,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { TaskService } from '../../../tasks/services/task.service';
import { TaskListResponse } from '../../../tasks/models/task.model';
import { EmployeeService } from '../../services/employee.service';
import { ConfirmationDialog } from '../../../../shared/components/confirmation-dialog/confirmation-dialog';

@Component({
  imports: [AsyncPipe, DatePipe, RouterLink, ConfirmationDialog],
  selector: 'app-employee-details',
  styleUrl: './employee-details.scss',
  templateUrl: './employee-details.html',
})
export class EmployeeDetails {
  private readonly employeeService = inject(EmployeeService);
  private readonly taskService = inject(TaskService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly retrySubject = new Subject<void>();
  private readonly retryTasksSubject = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly deleting = signal(false);
  protected readonly confirmationOpen = signal(false);
  protected readonly notfound = signal(false);
  protected readonly deleteError = signal('');
  protected readonly successMessage = signal('');
  protected readonly tasksLoading = signal(true);
  protected readonly tasksError = signal('');
  protected readonly taskPage = signal(1);
  protected readonly taskLimit = 10;
  protected readonly taskTotal = signal(0);
  private readonly taskPageChanges$ = toObservable(this.taskPage).pipe(skip(1));

  protected readonly employeeId = signal<string | null>(null);

  constructor() {
    const navigationState = this.router.getCurrentNavigation()?.extras.state;
    if (navigationState?.['employeeUpdated'] === true) {
      this.successMessage.set('Employee updated successfully.');
    }
  }

  protected readonly employee$ = this.route.paramMap.pipe(
    switchMap((params) => {
      const id = params.get('id');
      this.employeeId.set(id);

      if (!id) {
        this.notfound.set(true);
        this.loading.set(false);
        this.error.set('');
        return EMPTY;
      }

      this.notfound.set(false);
      this.error.set('');
      this.loading.set(true);
      return this.retrySubject.pipe(
        startWith(void 0),
        switchMap(() => {
          this.loading.set(true);
          this.error.set('');
          this.notfound.set(false);
          return this.employeeService.getEmployeeById(id).pipe(
            catchError((responseError: HttpErrorResponse) => {
              if (responseError.status === 404) this.notfound.set(true);
              else this.error.set(responseError.error?.message ?? 'Unable to load employee details. Please try again.');
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
      );
    }),
    takeUntilDestroyed(this.destroyRef),
  );

  protected readonly tasks$: Observable<TaskListResponse | null> = this.route.paramMap.pipe(
    switchMap((params) => {
      const id = params.get('id');
      this.taskPage.set(1);
      if (!id) {
        this.tasksLoading.set(false);
        return of(null);
      }
      return merge(
        this.retryTasksSubject.pipe(startWith(void 0)),
        this.taskPageChanges$,
      ).pipe(
        switchMap(() => {
          this.tasksLoading.set(true);
          this.tasksError.set('');
          return this.taskService
            .getAllTasks(this.taskPage(), this.taskLimit, undefined, undefined, undefined, 'updatedAt', 'desc', id)
            .pipe(
              catchError((responseError: HttpErrorResponse) => {
                this.tasksError.set(responseError.error?.message ?? 'Unable to load assigned tasks. Please try again.');
                return of(null);
              }),
              tap((response) => {
                if (response) this.taskTotal.set(response.data.pagination.total);
              }),
              finalize(() => this.tasksLoading.set(false)),
            );
        }),
      );
    }),
    takeUntilDestroyed(this.destroyRef),
  );

  protected initials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  protected retryEmployeeDetails(): void {
    this.retrySubject.next();
  }

  protected retryAssignedTasks(): void {
    this.retryTasksSubject.next();
  }

  protected onBackToList(): void {
    void this.router.navigate(['/employees']);
  }

  protected onEditEmployee(): void {
    const id = this.employeeId();
    if (id) void this.router.navigate(['/employees', id, 'edit']);
  }

  protected onDeleteEmployee(): void {
    const id = this.employeeId();
    if (!id || this.deleting()) return;
    this.deleteError.set('');
    this.confirmationOpen.set(true);
  }

  protected cancelDelete(): void {
    if (!this.deleting()) {
      this.confirmationOpen.set(false);
      this.deleteError.set('');
    }
  }

  protected confirmDelete(): void {
    const id = this.employeeId();
    if (!id || this.deleting() || !this.confirmationOpen()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.employeeService
      .deleteEmployee(id)
      .pipe(
        finalize(() => this.deleting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.confirmationOpen.set(false);
          void this.router.navigate(['/employees'], { state: { employeeDeleted: true } });
        },
        error: (responseError: HttpErrorResponse) => {
          this.deleteError.set(responseError.error?.message ?? 'Failed to delete employee. Please try again.');
        },
      });
  }

  protected taskFirstVisible(total: number): number {
    return total === 0 ? 0 : (this.taskPage() - 1) * this.taskLimit + 1;
  }

  protected taskLastVisible(total: number): number {
    return Math.min(this.taskPage() * this.taskLimit, total);
  }
}
