import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, tap } from 'rxjs';
import { Employee, EmployeeDetailsResponse } from '../../../employees/models/employee.model';
import { EmployeeService } from '../../../employees/services/employee.service';
import { CreateTaskDto, Task, TaskEmployee, UpdateTaskDto, taskPriority, taskStatus } from '../../models/task.model';
import { TaskService } from '../../services/task.service';

const validOptionalDate: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (!value) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { date: true };
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? { date: true } : null;
};

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-task-form',
  templateUrl: './task-form.html',
})
export class TaskForm {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly employeeService = inject(EmployeeService);
  private readonly taskService = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);
  private originalTask: Task | null = null;
  private originalDueDateInput = '';

  protected readonly taskId = this.route.snapshot.paramMap.get('id');
  protected readonly isEditMode = !!this.taskId;
  protected readonly employees = signal<Employee[]>([]);
  protected readonly assignedEmployee = signal<TaskEmployee | null>(null);
  protected readonly missingAssignedEmployee = computed(() => {
    const assigned = this.assignedEmployee();
    if (!this.isEditMode || !assigned) return null;
    return this.employees().some((employee) => employee._id === assigned._id) ? null : assigned;
  });
  protected readonly isLoadingEmployees = signal(false);
  protected readonly employeeError = signal('');
  protected readonly isSubmitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly apiFieldErrors = signal<Record<string, string>>({});
  protected readonly submitted = signal(false);
  protected readonly isLoadingTask = signal(false);
  protected readonly taskLoadError = signal('');
  protected readonly successMessage = signal('');
  protected readonly savedTaskId = signal<string | null>(null);

  protected readonly taskForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    description: ['', [Validators.required, Validators.maxLength(2000)]],
    priority: ['medium' as taskPriority, [Validators.required, Validators.pattern(/^(low|medium|high)$/)]],
    dueDate: ['', [validOptionalDate]],
    employeeId: ['', [Validators.required, Validators.pattern(/^[0-9a-fA-F]{24}$/)]],
    status: ['todo' as taskStatus, [Validators.required, Validators.pattern(/^(todo|in-progress|completed)$/)]],
  });

  constructor() {
    this.taskForm.valueChanges
      .pipe(
        tap(() => {
          this.submitError.set('');
          this.apiFieldErrors.set({});
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  ngOnInit(): void {
    this.loadEmployees();
    if (this.taskId) this.loadTaskForEdit(this.taskId);
  }

  protected loadEmployees(): void {
    this.employeeError.set('');
    this.isLoadingEmployees.set(true);
    this.employeeService
      .getAllEmployees(1, 100, undefined, undefined, undefined, 'name', 'asc')
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingEmployees.set(false)),
      )
      .subscribe({
        next: (response) => this.employees.set(response.data.employees),
        error: (error: HttpErrorResponse) => {
          this.employeeError.set(error.error?.message ?? 'Unable to load employees. Please try again.');
        },
      });
  }

  protected loadTaskForEdit(taskId = this.taskId): void {
    if (!taskId) return;
    this.taskLoadError.set('');
    this.isLoadingTask.set(true);
    this.taskService
      .getTaskById(taskId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingTask.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response?.data) {
            this.taskLoadError.set('Task details were not returned. Please try again.');
            return;
          }
          const task = response.data;
          this.originalTask = task;
          this.originalDueDateInput = this.toDateInputValue(task.dueDate);
          this.assignedEmployee.set(task.employeeId);
          this.taskForm.patchValue({
            title: task.title,
            description: task.description ?? '',
            priority: task.priority,
            dueDate: this.originalDueDateInput,
            employeeId: task.employeeId?._id ?? '',
            status: task.status,
          });
        },
        error: (error: HttpErrorResponse) => {
          this.taskLoadError.set(
            error.status === 404
              ? 'Task not found. It may have been removed.'
              : error.error?.message ?? 'Unable to load task details. Please try again.',
          );
        },
      });
  }

  protected fieldError(field: keyof typeof this.taskForm.controls): string {
    const control = this.taskForm.controls[field];
    if ((control.touched || this.submitted()) && control.hasError('required')) {
      const messages: Record<string, string> = {
        title: 'Task title is required.',
        description: 'Description is required.',
        priority: 'Select a priority.',
        employeeId: 'Select an employee.',
        status: 'Select a task status.',
      };
      return messages[field] ?? '';
    }
    if ((control.touched || this.submitted()) && control.hasError('minlength')) return 'Title must be at least 3 characters.';
    if ((control.touched || this.submitted()) && control.hasError('maxlength')) {
      return field === 'title' ? 'Title cannot exceed 100 characters.' : 'Description cannot exceed 2000 characters.';
    }
    if ((control.touched || this.submitted()) && control.hasError('pattern')) {
      if (field === 'employeeId') return 'Select a valid employee.';
      if (field === 'priority') return 'Select a supported priority.';
      if (field === 'status') return 'Select a supported status.';
    }
    if ((control.touched || this.submitted()) && control.hasError('date')) return 'Enter a valid due date.';
    return this.apiFieldErrors()[field] ?? '';
  }

  protected onSubmit(): void {
    if (this.isSubmitting() || this.isLoadingTask() || this.isLoadingEmployees() || this.taskLoadError() || this.employeeError()) return;
    this.submitted.set(true);
    if (this.taskForm.invalid) {
      this.taskForm.markAllAsTouched();
      return;
    }
    if (this.isEditMode && (!this.taskId || !this.originalTask)) {
      this.submitError.set('Task details are unavailable. Reload the task before saving.');
      return;
    }

    this.submitError.set('');
    this.apiFieldErrors.set({});
    this.isSubmitting.set(true);
    const formValue = this.taskForm.getRawValue();

    if (this.isEditMode && this.taskId && this.originalTask) {
      const taskData: UpdateTaskDto = {};
      if (formValue.title !== this.originalTask.title) taskData.title = formValue.title;
      if (formValue.description !== this.originalTask.description) taskData.description = formValue.description;
      if (formValue.priority !== this.originalTask.priority) taskData.priority = formValue.priority;
      if (formValue.status !== this.originalTask.status) taskData.status = formValue.status;
      if (formValue.employeeId !== (this.originalTask.employeeId?._id ?? '')) taskData.employeeId = formValue.employeeId;
      if (formValue.dueDate !== this.originalDueDateInput) taskData.dueDate = this.serializeDueDate(formValue.dueDate);

      if (!Object.keys(taskData).length) {
        this.isSubmitting.set(false);
        this.savedTaskId.set(this.taskId);
        this.successMessage.set('No changes to save. Your task is up to date.');
        return;
      }

      this.taskService
        .updateTask(this.taskId, taskData)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.isSubmitting.set(false)),
        )
        .subscribe({
          next: (response) => {
            this.savedTaskId.set(response.data?._id ?? this.taskId);
            this.successMessage.set('Task updated successfully.');
          },
          error: (error: HttpErrorResponse) => this.showSubmissionError(error, 'Unable to update task.'),
        });
      return;
    }

    const taskData: CreateTaskDto = {
      title: formValue.title,
      description: formValue.description,
      priority: formValue.priority,
      employeeId: formValue.employeeId,
      ...(formValue.dueDate ? { dueDate: this.serializeDueDate(formValue.dueDate) ?? undefined } : {}),
    };
    this.taskService
      .createTask(taskData)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.savedTaskId.set(response.data?._id ?? null);
          this.successMessage.set('Task created successfully.');
        },
        error: (error: HttpErrorResponse) => this.showSubmissionError(error, 'Unable to create task.'),
      });
  }

  protected onBackToTasks(): void {
    void this.router.navigate(['/tasks']);
  }

  protected onCancel(): void {
    if (this.isEditMode && this.taskId) void this.router.navigate(['/tasks', this.taskId]);
    else this.onBackToTasks();
  }

  protected viewSavedTask(): void {
    const id = this.savedTaskId();
    if (id) void this.router.navigate(['/tasks', id]);
    else this.onBackToTasks();
  }

  protected retryEmployeeLoading(): void {
    this.loadEmployees();
  }

  protected retryTaskLoading(): void {
    this.loadTaskForEdit();
  }

  private toDateInputValue(value?: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
  }

  private serializeDueDate(value: string): string | null {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
    return date.toISOString();
  }

  private showSubmissionError(error: HttpErrorResponse, fallback: string): void {
    this.submitError.set(error.error?.message ?? fallback);
    const errors = error.error?.errors;
    if (!Array.isArray(errors)) return;
    const parsed: Record<string, string> = {};
    for (const item of errors) {
      const field = typeof item?.field === 'string'
        ? item.field
        : Array.isArray(item?.path) && typeof item.path[0] === 'string'
          ? item.path[0]
          : null;
      if (field && typeof item?.message === 'string') parsed[field] = item.message;
    }
    this.apiFieldErrors.set(parsed);
  }
}
