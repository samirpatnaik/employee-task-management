import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, HostListener, OnInit, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Subject, catchError, finalize, of, switchMap, tap, timer } from 'rxjs';
import { Employee } from '../../../employees/models/employee.model';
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

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-task-form',
  templateUrl: './task-form.html',
})
export class TaskForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly employeeService = inject(EmployeeService);
  private readonly taskService = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly employeeQueries$ = new Subject<{ search: string; page: number; append: boolean; debounce: boolean }>();
  private originalTask: Task | null = null;
  private originalDueDateInput = '';
  private loadedEmployeeSearch: string | null = null;

  @ViewChild('employeeSearchInput')
  protected set employeeSearchInput(input: ElementRef<HTMLInputElement> | undefined) {
    if (input && this.employeeSelectorOpen()) queueMicrotask(() => input.nativeElement.focus());
  }

  protected readonly taskId = this.route.snapshot.paramMap.get('id');
  protected readonly isEditMode = !!this.taskId;
  protected readonly employees = signal<Employee[]>([]);
  protected readonly employeeSelectorOpen = signal(false);
  protected readonly employeeSearchTerm = signal('');
  protected readonly activeEmployeeIndex = signal(-1);
  protected readonly employeePage = signal(1);
  protected readonly employeeTotalPages = signal(0);
  protected readonly employeeTotal = signal(0);
  protected readonly selectedEmployee = signal<Employee | TaskEmployee | null>(null);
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
    title: ['', [trimmedRequired, trimmedMinLength(3), trimmedMaxLength(100)]],
    description: ['', [trimmedRequired, trimmedMaxLength(2000)]],
    priority: this.fb.nonNullable.control<taskPriority>('medium', [Validators.required, Validators.pattern(/^(low|medium|high)$/)]),
    dueDate: ['', [validOptionalDate]],
    employeeId: ['', [Validators.required, Validators.pattern(/^[0-9a-fA-F]{24}$/)]],
    status: this.fb.nonNullable.control<taskStatus>('todo', [Validators.required, Validators.pattern(/^(todo|in-progress|completed)$/)]),
  });

  constructor() {
    this.employeeQueries$
      .pipe(
        switchMap((request) => {
          this.isLoadingEmployees.set(true);
          this.employeeError.set('');
          const waitForSearch = request.debounce ? timer(300) : of(0);
          return waitForSearch.pipe(
            switchMap(() => this.employeeService.getAllEmployees(
              request.page,
              20,
              request.search || undefined,
              undefined,
              undefined,
              'name',
              'asc',
            )),
            tap((response) => {
              const fetched = response.data.employees;
              this.employees.update((current) => {
                if (!request.append) return fetched;
                const byId = new Map(current.map((employee) => [employee._id, employee]));
                for (const employee of fetched) byId.set(employee._id, employee);
                return [...byId.values()];
              });
              this.employeePage.set(response.data.pagination.page);
              this.employeeTotalPages.set(response.data.pagination.totalPages);
              this.employeeTotal.set(response.data.pagination.total);
              this.loadedEmployeeSearch = request.search;
              this.activeEmployeeIndex.set(-1);
            }),
            catchError((error: HttpErrorResponse) => {
              this.employeeError.set(error.error?.message ?? 'Unable to load employees. Please try again.');
              return EMPTY;
            }),
            finalize(() => this.isLoadingEmployees.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();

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
    if (this.taskId) this.loadTaskForEdit(this.taskId);
  }

  @HostListener('document:mousedown', ['$event'])
  protected closeEmployeeSelectorOnOutsideClick(event: MouseEvent): void {
    if (this.employeeSelectorOpen() && event.target instanceof Node && !this.hostElement.nativeElement.contains(event.target)) {
      this.closeEmployeeSelector(false);
    }
  }

  @HostListener('document:focusin', ['$event'])
  protected closeEmployeeSelectorOnFocusOutside(event: FocusEvent): void {
    if (this.employeeSelectorOpen() && event.target instanceof Node && !this.hostElement.nativeElement.contains(event.target)) {
      this.closeEmployeeSelector(false);
    }
  }

  private readonly hostElement = inject(ElementRef<HTMLElement>);

  protected toggleEmployeeSelector(): void {
    if (this.employeeSelectorOpen()) {
      this.closeEmployeeSelector();
      return;
    }
    this.employeeSelectorOpen.set(true);
    this.loadEmployeesPage(1, false, false);
  }

  protected onEmployeeTriggerKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    if (!this.employeeSelectorOpen()) this.toggleEmployeeSelector();
  }

  protected closeEmployeeSelector(restoreFocus = true): void {
    this.employeeSelectorOpen.set(false);
    this.activeEmployeeIndex.set(-1);
    if (restoreFocus) queueMicrotask(() => this.employeeSelectorTrigger?.nativeElement.focus());
  }

  @ViewChild('employeeSelectorTrigger')
  private employeeSelectorTrigger?: ElementRef<HTMLButtonElement>;

  protected onEmployeeSearchChange(search: string): void {
    this.employeeSearchTerm.set(search);
    this.activeEmployeeIndex.set(-1);
    this.employees.set([]);
    this.employeePage.set(1);
    this.employeeTotalPages.set(0);
    this.employeeTotal.set(0);
    this.loadEmployeesPage(1, false, true);
  }

  protected onEmployeeSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.onEmployeeSearchChange(event.target.value);
  }

  protected loadMoreEmployees(): void {
    if (this.isLoadingEmployees() || this.employeePage() >= this.employeeTotalPages()) return;
    this.loadEmployeesPage(this.employeePage() + 1, true, false);
  }

  protected retryEmployeeLoading(): void {
    this.loadEmployeesPage(1, false, false);
  }

  protected onEmployeeSearchKeydown(event: KeyboardEvent): void {
    const lastIndex = this.employees().length - 1;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeEmployeeSelector();
    } else if (event.key === 'ArrowDown' && lastIndex >= 0) {
      event.preventDefault();
      this.activeEmployeeIndex.update((index) => Math.min(index + 1, lastIndex));
    } else if (event.key === 'ArrowUp' && lastIndex >= 0) {
      event.preventDefault();
      this.activeEmployeeIndex.update((index) => Math.max(index <= 0 ? 0 : index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (this.activeEmployeeIndex() >= 0) {
        const employee = this.employees()[this.activeEmployeeIndex()];
        if (employee) this.selectEmployee(employee);
      }
    }
  }

  protected activateEmployeeOption(index: number): void {
    this.activeEmployeeIndex.set(index);
  }

  protected selectEmployee(employee: Employee): void {
    this.taskForm.controls.employeeId.setValue(employee._id);
    this.taskForm.controls.employeeId.markAsTouched();
    this.selectedEmployee.set(employee);
    this.closeEmployeeSelector();
  }

  private loadEmployeesPage(page: number, append: boolean, debounce: boolean): void {
    const search = this.employeeSearchTerm().trim();
    if (!append && !debounce && this.loadedEmployeeSearch === search && !this.employeeError()) return;
    this.employeeQueries$.next({ search, page, append, debounce });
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
          this.selectedEmployee.set(task.employeeId);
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
    if (this.isSubmitting() || this.isLoadingTask() || this.taskLoadError()) return;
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
      const title = formValue.title.trim();
      const description = formValue.description.trim();
      if (title !== this.originalTask.title.trim()) taskData.title = title;
      if (description !== this.originalTask.description.trim()) taskData.description = description;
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
      title: formValue.title.trim(),
      description: formValue.description.trim(),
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
