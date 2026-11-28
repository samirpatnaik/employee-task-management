import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { EmployeeService } from '../../../employees/services/employee.service';
import { Employee } from '../../../employees/models/employee.model';
import { Router, ActivatedRoute } from '@angular/router';
import { CreateTaskDto, taskPriority, UpdateTaskDto, taskStatus } from '../../models/task.model';
import { TaskService } from '../../services/task.service';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-task-form',
  styleUrl: './task-form.scss',
  templateUrl: './task-form.html',
})
export class TaskForm implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private employeeService = inject(EmployeeService);
  private taskService = inject(TaskService);
  readonly employees = signal<Employee[]>([]);
  readonly isLoadingEmployees = signal<boolean>(false);
  readonly employeeError = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly submitError = signal<string | null>(null);
  readonly isEditMode = signal<boolean>(false);
  readonly taskId = signal<string | null>(null);
  readonly isLoadingTask = signal<boolean>(false);
  readonly taskLoadError = signal<string | null>(null);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.taskId.set(id);
      this.loadTaskForEdit(id);
    }
    this.loadEmployees();
  }

  loadEmployees() {
    this.employeeError.set(null);
    this.isLoadingEmployees.set(true);
    this.employeeService
      .getAllEmployees(1, 100)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.employees.set(response.data.employees);
          this.isLoadingEmployees.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.employeeError.set('Error fetching employees');
          this.isLoadingEmployees.set(false);
          console.error('Error fetching employees:', error);
        },
      });
  }

  loadTaskForEdit(taskId: string) {
    this.isLoadingTask.set(true);
    this.taskLoadError.set(null);

    this.taskService
      .getTaskById(taskId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const task = response.data;
          this.taskForm.patchValue({
            title: task.title,
            description: task.description,
            priority: task.priority,
            dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
            employeeId: task.employeeId?._id || '',
            status: task.status,
          });
          this.isLoadingTask.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.taskLoadError.set(error.error?.message ?? 'Error fetching task details');
          this.isLoadingTask.set(false);
          console.error('Error fetching task details:', error);
        },
      });
  }

  retryEmployeeLoading() {
    this.loadEmployees();
  }

  retryTaskLoading() {
    const id = this.taskId();

    if (id) {
      this.loadTaskForEdit(id);
    }
  }

  onSubmit() {
    if (
      this.isLoadingTask() ||
      this.isLoadingEmployees() ||
      this.employeeError() ||
      this.taskLoadError()
    ) {
      return;
    }

    if (this.taskForm.invalid) {
      this.taskForm.markAllAsTouched();
      return;
    }

    if (this.isSubmitting()) {
      return;
    }

    if (this.isEditMode() && !this.taskId()) {
      this.submitError.set('Task ID is missing.');
      return;
    }

    const formValue = this.taskForm.getRawValue();
    this.isSubmitting.set(true);
    this.submitError.set(null);

    if (this.isEditMode() && this.taskId()) {
      const taskData: UpdateTaskDto = {
        ...formValue,
        dueDate: formValue.dueDate
          ? new Date(`${formValue.dueDate}T00:00:00.000Z`).toISOString()
          : null,
      };
      this.taskService.updateTask(this.taskId()!, taskData).subscribe({
        next: (response) => {
          console.log('Task updated successfully:', response);
          this.isSubmitting.set(false);
          this.router.navigate(['/tasks']);
        },
        error: (error: HttpErrorResponse) => {
          this.submitError.set(
            error.error?.message ?? 'An error occurred while updating the task.',
          );
          this.isSubmitting.set(false);
          console.error('Error updating task:', error);
        },
      });
      return;
    }

    const taskData: CreateTaskDto = {
      title: formValue.title,
      description: formValue.description,
      priority: formValue.priority as taskPriority,
      dueDate: formValue.dueDate
        ? new Date(`${formValue.dueDate}T00:00:00.000Z`).toISOString()
        : undefined,
      employeeId: formValue.employeeId,
    };

    this.taskService.createTask(taskData).subscribe({
      next: (response) => {
        console.log('Task created successfully:', response);
        this.isSubmitting.set(false);
        this.router.navigate(['/tasks']);
      },
      error: (error: HttpErrorResponse) => {
        this.submitError.set(error.error?.message ?? 'An error occurred while creating the task.');
        this.isSubmitting.set(false);
        console.error('Error creating task:', error);
      },
    });
  }

  taskForm = this.formBuilder.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    description: ['', [Validators.required, Validators.maxLength(2000)]],
    priority: ['medium' as taskPriority, [Validators.required]],
    dueDate: [''],
    employeeId: ['', [Validators.required]],
    status: ['todo' as taskStatus, [Validators.required]],
  });
}
