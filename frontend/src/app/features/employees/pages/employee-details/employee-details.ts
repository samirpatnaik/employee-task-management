import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, switchMap, finalize, startWith } from 'rxjs';
import { EmployeeService } from '../../services/employee.service';
import { ActivatedRoute, Router } from '@angular/router';
import { AsyncPipe } from '@angular/common';

@Component({
  imports: [AsyncPipe],
  selector: 'app-employee-details',
  styleUrl: './employee-details.scss',
  templateUrl: './employee-details.html',
})
export class EmployeeDetails {
  private readonly employeeService = inject(EmployeeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly retrySubject = new Subject<void>();

  loading = signal(true);
  error = signal('');
  deleting = signal(false);
  notfound = signal(false);
  deleteError = signal('');

  private readonly destroyRef = inject(DestroyRef);

  employeeId = signal<string | null>(null);
  employee$ = this.route.paramMap.pipe(
    switchMap((params) => {
      const id = params.get('id');

      this.employeeId.set(id);

      if (!id) {
        this.notfound.set(true);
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

          return this.employeeService.getEmployeeById(id).pipe(
            catchError((error) => {
              this.error.set(
                error?.error?.message ?? 'Unable to load employee details. Please try again.',
              );
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
      );
    }),
    takeUntilDestroyed(this.destroyRef),
  );

  retryEmployeeDetails() {
    this.retrySubject.next();
  }

  onBackToList() {
    this.router.navigate(['/employees']);
  }

  onEditEmployee() {
    const id = this.employeeId();

    if (id) {
      this.router.navigate(['/employees', id, 'edit']);
    }
  }

  onDeleteEmployee() {
    const id = this.employeeId();

    if (!id || this.deleting()) {
      return;
    }

    const confirmation = window.confirm('Are you sure you want to delete this employee?');
    if (!confirmation) {
      return;
    }

    this.deleting.set(true);
    this.deleteError.set('');
    this.employeeService
      .deleteEmployee(id)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.router.navigate(['/employees']);
        },
        error: (error) => {
          this.deleteError.set(
            error?.error?.message ?? 'Failed to delete employee. Please try again.',
          );
        },
      });
  }
}
