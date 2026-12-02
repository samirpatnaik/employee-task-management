import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormControl, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, tap } from 'rxjs';
import { Employee, EmployeeCreateRequest, EmployeeUpdateRequest } from '../../models/employee.model';
import { EmployeeService } from '../../services/employee.service';

const trimmedRequired: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  String(control.value ?? '').trim().length ? null : { required: true };
const trimmedMinLength = (minimum: number): ValidatorFn => (control: AbstractControl): ValidationErrors | null => {
  const actualLength = String(control.value ?? '').trim().length;
  return actualLength >= minimum ? null : { minlength: { requiredLength: minimum, actualLength } };
};
const trimmedMaxLength = (maximum: number): ValidatorFn => (control: AbstractControl): ValidationErrors | null => {
  const actualLength = String(control.value ?? '').trim().length;
  return actualLength <= maximum ? null : { maxlength: { requiredLength: maximum, actualLength } };
};
const trimmedEmail: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const trimmedControl = new FormControl(String(control.value ?? '').trim(), { nonNullable: true });
  return Validators.email(trimmedControl);
};

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-employee-form',
  styleUrl: './employee-form.scss',
  templateUrl: './employee-form.html',
})
export class EmployeeForm {
  private readonly fb = inject(FormBuilder);
  private readonly employeeService = inject(EmployeeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private originalEmployee: Employee | null = null;

  protected readonly employeeId = this.route.snapshot.paramMap.get('id');
  protected readonly isEditMode = !!this.employeeId;
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly noChangesMessage = signal('');
  protected readonly apiFieldErrors = signal<Record<string, string>>({});
  protected readonly isLoadingEmployee = signal(false);
  protected readonly loadError = signal('');

  protected readonly employeeForm = this.fb.nonNullable.group({
    name: ['', [trimmedRequired, trimmedMinLength(2), trimmedMaxLength(100)]],
    email: ['', [trimmedRequired, trimmedEmail]],
    phone: [''],
    department: ['', [trimmedRequired, trimmedMinLength(2)]],
    designation: ['', [trimmedRequired, trimmedMinLength(2)]],
    status: this.fb.nonNullable.control<'active' | 'inactive'>('active'),
  });

  constructor() {
    this.employeeForm.valueChanges
      .pipe(
        tap(() => {
          this.error.set('');
          this.noChangesMessage.set('');
          this.apiFieldErrors.set({});
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();

    if (this.employeeId) this.loadEmployeeDetails();
  }

  protected loadEmployeeDetails(): void {
    if (!this.employeeId) return;
    this.isLoadingEmployee.set(true);
    this.loadError.set('');
    this.employeeService
      .getEmployeeById(this.employeeId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingEmployee.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response?.data) {
            this.loadError.set('Employee details were not returned. Please try again.');
            return;
          }
          const employee = response.data;
          this.originalEmployee = employee;
          this.employeeForm.patchValue({
            name: employee.name,
            email: employee.email,
            phone: employee.phone ?? '',
            department: employee.department,
            designation: employee.designation,
            status: employee.status,
          });
        },
        error: (responseError: HttpErrorResponse) => {
          this.loadError.set(
            responseError.status === 404
              ? 'Employee not found. It may have been removed.'
              : responseError.error?.message ?? 'Unable to load employee details. Please try again.',
          );
        },
      });
  }

  protected fieldError(field: keyof typeof this.employeeForm.controls): string {
    const control = this.employeeForm.controls[field];
    if (control.touched && control.hasError('required')) {
      const labels: Record<string, string> = {
        name: 'Full name is required.',
        email: 'Email address is required.',
        department: 'Department is required.',
        designation: 'Designation is required.',
        status: 'Employment status is required.',
        phone: '',
      };
      return labels[field] ?? '';
    }
    if (control.touched && control.hasError('minlength')) {
      const labels: Record<string, string> = {
        name: 'Full name must be at least 2 characters.',
        department: 'Department must be at least 2 non-whitespace characters.',
        designation: 'Designation must be at least 2 non-whitespace characters.',
      };
      return labels[field] ?? '';
    }
    if (control.touched && control.hasError('maxlength')) return 'Full name cannot exceed 100 characters.';
    if (control.touched && control.hasError('email')) return 'Enter a valid email address.';
    return this.apiFieldErrors()[field] ?? '';
  }

  protected clearSubmissionErrors(): void {
    this.error.set('');
    this.noChangesMessage.set('');
    this.apiFieldErrors.set({});
  }

  protected onCancel(): void {
    if (this.isEditMode && this.employeeId) {
      void this.router.navigate(['/employees', this.employeeId]);
    } else {
      void this.router.navigate(['/employees']);
    }
  }

  protected onBackToEmployees(): void {
    void this.router.navigate(['/employees']);
  }

  protected retryEmployeeLoading(): void {
    this.loadEmployeeDetails();
  }

  protected onSubmit(): void {
    if (this.saving() || this.isLoadingEmployee() || this.loadError()) return;
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      return;
    }

    this.error.set('');
    this.apiFieldErrors.set({});
    const formData = this.employeeForm.getRawValue();
    const normalized = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      department: formData.department.trim(),
      designation: formData.designation.trim(),
      status: formData.status,
    };

    if (this.isEditMode && this.employeeId && this.originalEmployee) {
      const updateData: EmployeeUpdateRequest = {};
      if (normalized.name !== this.originalEmployee.name.trim()) updateData.name = normalized.name;
      if (normalized.email !== this.originalEmployee.email.trim()) updateData.email = normalized.email;
      if (normalized.phone !== (this.originalEmployee.phone ?? '').trim()) updateData.phone = normalized.phone;
      if (normalized.department !== this.originalEmployee.department.trim()) updateData.department = normalized.department;
      if (normalized.designation !== this.originalEmployee.designation.trim()) updateData.designation = normalized.designation;
      if (normalized.status !== this.originalEmployee.status) updateData.status = normalized.status;

      if (!Object.keys(updateData).length) {
        this.noChangesMessage.set('No changes to save. Your employee details are up to date.');
        return;
      }

      this.saving.set(true);
      this.employeeService
        .updateEmployee(this.employeeId, updateData)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.saving.set(false)),
        )
        .subscribe({
          next: () => void this.router.navigate(['/employees', this.employeeId], { state: { employeeUpdated: true } }),
          error: (responseError: HttpErrorResponse) => this.showSubmissionError(responseError, 'Unable to update employee.'),
        });
      return;
    }

    const createData: EmployeeCreateRequest = {
      name: normalized.name,
      email: normalized.email,
      department: normalized.department,
      designation: normalized.designation,
      ...(normalized.phone ? { phone: normalized.phone } : {}),
    };
    this.saving.set(true);
    this.employeeService
      .createEmployee(createData)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => void this.router.navigate(['/employees'], { state: { employeeCreated: true } }),
        error: (responseError: HttpErrorResponse) => this.showSubmissionError(responseError, 'Unable to create employee.'),
      });
  }

  private showSubmissionError(responseError: HttpErrorResponse, fallback: string): void {
    this.error.set(responseError.error?.message ?? fallback);
    const fieldErrors = responseError.error?.errors;
    if (Array.isArray(fieldErrors)) {
      const parsed: Record<string, string> = {};
      for (const item of fieldErrors) {
        if (item && typeof item.field === 'string' && typeof item.message === 'string') {
          parsed[item.field] = item.message;
        }
      }
      this.apiFieldErrors.set(parsed);
    }
  }
}
