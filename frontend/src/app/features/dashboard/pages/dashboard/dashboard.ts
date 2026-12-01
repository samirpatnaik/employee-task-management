import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, exhaustMap, finalize, startWith, tap } from 'rxjs';
import { DashboardRecentTask, DashboardSummary } from '../../models/dashboard.model';
import { DashboardService } from '../../services/dashboard.service';

@Component({
  imports: [DatePipe, DecimalPipe, RouterLink],
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly dashboardService = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refreshRequests = new Subject<void>();

  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly errorMessage = signal('');
  protected readonly isLoading = signal(true);
  protected readonly lastUpdated = signal<Date | null>(null);
  protected readonly pendingTaskCount = computed(() => {
    const data = this.summary();
    return data ? data.statusCounts.todo + data.statusCounts['in-progress'] : 0;
  });
  protected readonly completedPercentage = computed(() =>
    this.percentage(this.summary()?.statusCounts.completed ?? 0, this.summary()?.taskTotal ?? 0),
  );
  protected readonly pendingPercentage = computed(() =>
    this.percentage(this.pendingTaskCount(), this.summary()?.taskTotal ?? 0),
  );

  constructor() {
    this.refreshRequests
      .pipe(
        startWith(void 0),
        exhaustMap(() => {
          this.isLoading.set(true);
          this.errorMessage.set('');
          return this.dashboardService.getSummary().pipe(
            tap((response) => {
              this.summary.set(response.data);
              this.lastUpdated.set(new Date());
            }),
            catchError((error: HttpErrorResponse) => {
              this.errorMessage.set(
                error.error?.message ?? 'Dashboard data could not be loaded. Check the connection and try again.',
              );
              return EMPTY;
            }),
            finalize(() => this.isLoading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  protected refresh(): void {
    this.refreshRequests.next();
  }

  protected percentage(value: number, total: number): number {
    return total > 0 ? Math.round((value / total) * 100) : 0;
  }

  protected isOverdue(task: DashboardRecentTask): boolean {
    if (!task.dueDate || task.status === 'completed') return false;
    const dueDate = new Date(task.dueDate);
    if (Number.isNaN(dueDate.getTime())) return false;
    dueDate.setUTCHours(0, 0, 0, 0);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return dueDate < today;
  }

  protected statusLabel(status: DashboardRecentTask['status']): string {
    return status === 'todo' ? 'To do' : status === 'in-progress' ? 'In progress' : 'Completed';
  }

  protected priorityLabel(priority: DashboardRecentTask['priority']): string {
    return priority.charAt(0).toUpperCase() + priority.slice(1);
  }
}
