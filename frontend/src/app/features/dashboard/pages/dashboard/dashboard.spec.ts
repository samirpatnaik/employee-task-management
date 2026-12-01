import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Dashboard } from './dashboard';
import { DashboardSummaryResponse } from '../../models/dashboard.model';
import { DashboardService } from '../../services/dashboard.service';

const response: DashboardSummaryResponse = {
  success: true,
  message: 'Dashboard summary retrieved successfully',
  data: {
    employeeTotal: 25,
    taskTotal: 40,
    statusCounts: { todo: 12, 'in-progress': 16, completed: 12 },
    priorityCounts: { low: 12, medium: 18, high: 10 },
    overdueTaskCount: 3,
    recentTasks: [],
  },
};

describe('Dashboard', () => {
  let getSummary: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getSummary = vi.fn().mockReturnValue(of(response));
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: DashboardService, useValue: { getSummary } },
      ],
    }).compileComponents();
  });

  it('renders workforce metrics and distributions from the summary response', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(Array.from(element.querySelectorAll('.kpi-value'), (node) => node.textContent?.trim())).toEqual([
      '25', '40', '12', '28', '3',
    ]);
    expect(element.textContent).toContain('30% of all tasks');
    expect(element.textContent).toContain('70% of all tasks');
    expect(element.textContent).toContain('Tasks by status');
    expect(element.textContent).toContain('Tasks by priority');
    expect(getSummary).toHaveBeenCalledTimes(1);
  });

  it('shows zero and empty states without calculating invalid percentages', async () => {
    getSummary.mockReturnValue(of({
      success: true,
      message: 'Dashboard summary retrieved successfully',
      data: {
        employeeTotal: 0,
        taskTotal: 0,
        statusCounts: { todo: 0, 'in-progress': 0, completed: 0 },
        priorityCounts: { low: 0, medium: 0, high: 0 },
        overdueTaskCount: 0,
        recentTasks: [],
      },
    } satisfies DashboardSummaryResponse));

    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('No tasks yet');
    expect(element.textContent).toContain('No task data yet');
    expect(element.textContent).toContain('Create a task');
    expect(element.textContent).not.toContain('NaN');
  });

  it('allows retry after an API error', async () => {
    getSummary
      .mockReturnValueOnce(throwError(() => new Error('API unavailable')))
      .mockReturnValueOnce(of(response));

    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    fixture.detectChanges();
    const retryButton = (fixture.nativeElement as HTMLElement).querySelector('.error-state button');
    expect(retryButton?.textContent).toContain('Try again');

    retryButton?.dispatchEvent(new Event('click'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.kpi-value')?.textContent?.trim()).toBe('25');
    expect(getSummary).toHaveBeenCalledTimes(2);
  });
});
