import { AsyncPipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  debounceTime,
  finalize,
  merge,
  of,
  skip,
  shareReplay,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { EmployeeTable } from '../../components/employee-table/employee-table';
import { Employee, EmployeeListResponse } from '../../models/employee.model';
import { EmployeeService } from '../../services/employee.service';
import { ConfirmationDialog } from '../../../../shared/components/confirmation-dialog/confirmation-dialog';

type EmployeeSortField = 'name' | 'email' | 'department' | 'designation' | 'status' | 'createdAt';

@Component({
  imports: [AsyncPipe, DecimalPipe, EmployeeTable, ConfirmationDialog],
  selector: 'app-employee-list',
  styleUrl: './employee-list.scss',
  templateUrl: './employee-list.html',
})
export class EmployeeList {
  private readonly employeeService = inject(EmployeeService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshEmployee$ = new Subject<void>();

  protected readonly deleteError = signal('');
  protected readonly deleteSuccess = signal('');
  protected readonly totalEmployees = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly deletingEmployeeId = signal<string | null>(null);
  protected readonly employeeToDelete = signal<Employee | null>(null);
  protected readonly search = signal('');
  protected readonly status = signal<'active' | 'inactive' | ''>('');
  protected readonly department = signal('');
  protected readonly page = signal(1);
  protected readonly limit = 10;
  protected readonly sortBy = signal<EmployeeSortField>('createdAt');
  protected readonly sortOrder = signal<'asc' | 'desc'>('desc');
  @ViewChild('directoryTitle') private directoryTitle!: ElementRef<HTMLHeadingElement>;

  constructor() {
    const navigationState = this.router.getCurrentNavigation()?.extras.state;
    if (navigationState?.['employeeDeleted'] === true) {
      this.deleteSuccess.set('Employee deleted successfully.');
    } else if (navigationState?.['employeeCreated'] === true) {
      this.deleteSuccess.set('Employee created successfully.');
    }
  }

  protected readonly departments$: Observable<string[]> = this.employeeService.getDepartments().pipe(
    switchMap((response) => of(response.data)),
    catchError(() => of([])),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  protected readonly employees$: Observable<EmployeeListResponse | null> = merge(
    this.refreshEmployee$.pipe(startWith(void 0)),
    merge(
      toObservable(this.search).pipe(skip(1)),
      toObservable(this.status).pipe(skip(1)),
      toObservable(this.department).pipe(skip(1)),
      toObservable(this.page).pipe(skip(1)),
      toObservable(this.sortBy).pipe(skip(1)),
      toObservable(this.sortOrder).pipe(skip(1)),
    ).pipe(debounceTime(250)),
  ).pipe(
    switchMap(() => {
      this.loading.set(true);
      this.error.set('');
      return this.employeeService
        .getAllEmployees(
          this.page(),
          this.limit,
          this.search().trim() || undefined,
          this.status() || undefined,
          this.department() || undefined,
          this.sortBy(),
          this.sortOrder(),
        )
        .pipe(
          catchError((responseError: HttpErrorResponse) => {
            this.error.set(responseError.error?.message ?? 'Unable to load employees. Please try again.');
            return of(null);
          }),
          tap((response) => {
            if (response) this.totalEmployees.set(response.data.pagination.total);
          }),
          finalize(() => this.loading.set(false)),
        );
    }),
    takeUntilDestroyed(this.destroyRef),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  onSearch(value: string): void {
    this.search.set(value);
    this.page.set(1);
  }

  protected onSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.onSearch(event.target.value);
  }

  protected onDepartmentSelect(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.onDepartmentChange(event.target.value);
  }

  protected onStatusSelect(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const value = event.target.value;
    if (value === '' || value === 'active' || value === 'inactive') this.onStatusChange(value);
  }

  onStatusChange(value: 'active' | 'inactive' | ''): void {
    this.status.set(value);
    this.page.set(1);
  }

  onDepartmentChange(value: string): void {
    this.department.set(value);
    this.page.set(1);
  }

  onSort(field: EmployeeSortField): void {
    if (this.sortBy() === field) {
      this.sortOrder.set(this.sortOrder() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortBy.set(field);
      this.sortOrder.set(field === 'createdAt' ? 'desc' : 'asc');
    }
    this.page.set(1);
  }

  protected sortLabel(field: EmployeeSortField): string {
    if (this.sortBy() !== field) return 'Sort';
    return this.sortOrder() === 'asc' ? 'Ascending' : 'Descending';
  }

  protected retry(): void {
    this.refreshEmployee$.next();
  }

  protected clearFilters(): void {
    this.search.set('');
    this.status.set('');
    this.department.set('');
    this.page.set(1);
  }

  protected onViewEmployee(employeeId: string): void {
    void this.router.navigate(['/employees', employeeId]);
  }

  protected onAddEmployee(): void {
    void this.router.navigate(['/employees/new']);
  }

  protected onEditEmployee(employeeId: string): void {
    void this.router.navigate(['/employees', employeeId, 'edit']);
  }

  protected onDeleteEmployee(employee: Employee): void {
    if (this.deletingEmployeeId() || this.employeeToDelete()) return;
    this.employeeToDelete.set(employee);
    this.deleteError.set('');
  }

  protected cancelDelete(): void {
    if (this.deletingEmployeeId()) return;
    this.employeeToDelete.set(null);
    this.deleteError.set('');
  }

  protected confirmDelete(): void {
    const employee = this.employeeToDelete();
    if (!employee || this.deletingEmployeeId()) return;
    const employeeId = employee._id;
    this.deletingEmployeeId.set(employeeId);
    this.deleteError.set('');
    this.deleteSuccess.set('');

    this.employeeService
      .deleteEmployee(employeeId)
      .pipe(
        catchError((responseError: HttpErrorResponse) => {
          this.deleteError.set(responseError.error?.message ?? 'Unable to delete employee. Please try again.');
          return EMPTY;
        }),
        finalize(() => this.deletingEmployeeId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.employeeToDelete.set(null);
          this.deleteSuccess.set('Employee deleted successfully.');
          window.setTimeout(() => {
            if (this.directoryTitle?.nativeElement.isConnected) this.directoryTitle.nativeElement.focus();
          });
          const updatedTotal = Math.max(0, this.totalEmployees() - 1);
          this.totalEmployees.set(updatedTotal);
          const lastPage = Math.max(1, Math.ceil(updatedTotal / this.limit));
          if (this.page() > lastPage) this.page.set(lastPage);
          else this.retry();
        },
      });
  }

  protected firstVisible(total: number): number {
    return total === 0 ? 0 : (this.page() - 1) * this.limit + 1;
  }

  protected lastVisible(total: number): number {
    return Math.min(this.page() * this.limit, total);
  }
}
