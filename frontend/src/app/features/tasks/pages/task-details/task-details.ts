import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { TaskService } from '../../services/task.service';
import { HttpErrorResponse } from '@angular/common/http';
import { Task } from '../../models/task.model';
import { ActivatedRoute } from '@angular/router';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, switchMap, catchError, startWith } from 'rxjs';

@Component({
  imports: [DatePipe],
  selector: 'app-task-details',
  styleUrl: './task-details.scss',
  templateUrl: './task-details.html',
})
export class TaskDetails implements OnInit {
  private taskService = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  readonly task = signal<Task | null>(null);
  readonly error = signal<string | null>(null);
  readonly isLoading = signal<boolean>(true);
  private readonly retrySubject = new Subject<void>();
  ngOnInit() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const taskId = params.get('id');

          if (!taskId) {
            this.task.set(null);
            this.error.set('Task ID is missing in the route.');
            this.isLoading.set(false);
            return EMPTY;
          }

          return this.retrySubject.pipe(
            startWith(undefined),
            switchMap(() => {
              this.task.set(null);
              this.isLoading.set(true);
              this.error.set(null);

              return this.taskService.getTaskById(taskId).pipe(
                catchError((error: HttpErrorResponse) => {
                  this.error.set(
                    error.error?.message ?? 'An error occurred while fetching task details.',
                  );
                  this.isLoading.set(false);
                  return EMPTY;
                }),
              );
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          this.task.set(response.data);
          this.isLoading.set(false);
        },
      });
  }

  retryTaskDetails() {
    this.retrySubject.next();
  }
}
