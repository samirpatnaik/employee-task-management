import { Component, inject, signal } from '@angular/core';
import { EmployeeService } from '../../services/employee.service';
import { AsyncPipe } from '@angular/common';
import {
  finalize,
  catchError,
  of,
  Subject,
  switchMap,
  startWith,
  merge,
  debounceTime,
  tap,
} from 'rxjs';
import { EmployeeTable } from '../../components/employee-table/employee-table';
import { Router } from '@angular/router';
import { toObservable } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  imports: [AsyncPipe, EmployeeTable],
  selector: 'app-employee-list',
  styleUrl: './employee-list.scss',
  templateUrl: './employee-list.html',
})
export class EmployeeList {
  private readonly employeeService = inject(EmployeeService);
  private readonly router = inject(Router);
  protected readonly Math = Math;
  deleteError = signal('');
  deleteSuccess = signal('');
  totalEmployees = signal(0);

  loading = signal(true);
  error = signal('');
  private readonly refreshEmployee$ = new Subject<void>();
  deletingEmployeeId = signal<string | null>(null);
  search = signal('');
  search$ = toObservable(this.search).pipe(
    debounceTime(300),
    tap(() => this.page.set(1)),
  );
  status = signal<'active' | 'inactive' | ''>('');
  status$ = toObservable(this.status).pipe(tap(() => this.page.set(1)));
  page = signal(1);
  limit = signal(2);
  page$ = toObservable(this.page);

  employees$ = merge(this.refreshEmployee$, this.search$, this.status$, this.page$).pipe(
    startWith(void 0),
    switchMap(() => {
      this.loading.set(true);
      this.error.set('');

      return this.employeeService
        .getAllEmployees(this.page(), this.limit(), this.search(), this.status() || undefined)
        .pipe(
          catchError(() => {
            this.error.set('Unable to load employees. Please try again.');
            return of(null);
          }),
          tap((response) => {
            if (response) {
              this.totalEmployees.set(response.data.pagination.total);
            }
          }),
          finalize(() => this.loading.set(false)),
        );
    }),
  );

  onViewEmployee(employeeId: string) {
    this.router.navigate(['/employees', employeeId]);
  }
  onAddEmployee() {
    this.router.navigate(['/employees/new']);
  }
  onEditEmployee(employeeId: string) {
    this.router.navigate(['/employees', employeeId, 'edit']);
  }

  onDeleteEmployee(employeeId: string) {
    if (this.deletingEmployeeId()) return;

    const confirmed = window.confirm('Are you sure you want to delete this employee?');

    if (!confirmed) return;

    this.deletingEmployeeId.set(employeeId);
    this.deleteError.set('');
    this.deleteSuccess.set('');

    this.employeeService
      .deleteEmployee(employeeId)
      .pipe(finalize(() => this.deletingEmployeeId.set(null)))
      .subscribe({
        next: () => {
          this.deleteSuccess.set('Employee deleted successfully.');

          const updatedTotal = Math.max(0, this.totalEmployees() - 1);
          this.totalEmployees.set(updatedTotal);

          const lastPage = Math.max(1, Math.ceil(updatedTotal / this.limit()));

          if (this.page() > lastPage) {
            this.page.set(lastPage);
          } else {
            this.refreshEmployee$.next();
          }
        },
        error: (error: HttpErrorResponse) => {
          this.deleteError.set(
            error.error?.message ?? 'Unable to delete employee. Please try again.',
          );
        },
      });
  }

  clearFilters() {
    this.search.set('');
    this.status.set('');
    this.page.set(1);
  }
}
