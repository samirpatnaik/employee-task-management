import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EmployeeService } from '../../services/employee.service';
import { ActivatedRoute, Router } from '@angular/router';
import { EmployeeUpdateRequest, EmployeeCreateRequest } from '../../models/employee.model';
import { finalize } from 'rxjs';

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

  employeeId = this.route.snapshot.paramMap.get('id');
  isEditMode = !!this.employeeId;
  saving = signal(false);
  error = signal('');
  isLoadingEmployee = signal(false);
  loadError = signal('');

  constructor() {
    if (this.employeeId) {
      this.loadEmployeeDetails();
    }
  }

  loadEmployeeDetails() {
    this.isLoadingEmployee.set(true);
    this.loadError.set('');

    this.employeeService
      .getEmployeeById(this.employeeId!)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingEmployee.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (response?.data) {
            const employee = response.data;

            this.employeeForm.patchValue({
              name: employee.name,
              email: employee.email,
              phone: employee.phone,
              department: employee.department,
              designation: employee.designation,
            });
          }
        },
        error: (error) => {
          this.loadError.set(
            error?.error?.message ?? 'Unable to load employee details. Please try again.',
          );
        },
      });
  }

  employeeForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    department: ['', [Validators.required, Validators.minLength(2)]],
    designation: ['', [Validators.required, Validators.minLength(2)]],
  });

  onCancel() {
    if (this.isEditMode && this.employeeId) this.router.navigate(['/employees', this.employeeId]);
    else this.router.navigate(['/employees']);
  }

  retryEmployeeLoading() {
    if (this.employeeId) {
      this.loadEmployeeDetails();
    }
  }

  onSubmit() {
    if (this.saving() || this.isLoadingEmployee() || this.loadError()) {
      return;
    }

    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      return;
    }

    this.error.set('');
    this.saving.set(true);
    const formData = this.employeeForm.getRawValue();

    if (this.isEditMode && this.employeeId) {
      this.employeeService
        .updateEmployee(this.employeeId, formData)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.saving.set(false)),
        )

        .subscribe({
          next: (response) => {
            this.router.navigate(['/employees', this.employeeId]);
          },
          error: (error) => {
            this.error.set(error?.error?.message ?? 'Unable to update employee');
            console.error('Unable to update employee:', error);
          },
        });
    } else {
      this.employeeService
        .createEmployee(formData)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.saving.set(false)),
        )
        .subscribe({
          next: () => {
            this.router.navigate(['/employees']);
          },
          error: (error) => {
            this.error.set(error?.error?.message ?? 'Unable to create employee');
            console.error('Unable to create employee:', error);
          },
        });
    }
  }
}
