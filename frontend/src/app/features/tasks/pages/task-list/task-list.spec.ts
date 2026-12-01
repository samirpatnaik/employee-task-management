import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { DashboardSummaryResponse } from '../../../dashboard/models/dashboard.model';
import { DashboardService } from '../../../dashboard/services/dashboard.service';
import { EmployeeListResponse } from '../../../employees/models/employee.model';
import { EmployeeService } from '../../../employees/services/employee.service';
import { TaskListResponse, Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { TaskList } from './task-list';

const employee = {
  _id: 'employee-1',
  name: 'Avery Morgan',
  email: 'avery@example.test',
  department: 'Engineering',
  designation: 'Engineer',
  status: 'active' as const,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
};

const task: Task = {
  _id: 'task-1',
  title: 'Review deployment checklist',
  description: 'Review the checklist before the next release.',
  status: 'in-progress',
  priority: 'high',
  dueDate: '2026-12-20T00:00:00.000Z',
  employeeId: { _id: employee._id, name: employee.name, email: employee.email, department: employee.department },
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-10T10:00:00.000Z',
};

const taskResponse: TaskListResponse = {
  success: true,
  message: 'Tasks retrieved successfully',
  data: {
    tasks: [task],
    pagination: { page: 1, limit: 10, total: 25, totalPages: 3 },
  },
};

const employeeResponse: EmployeeListResponse = {
  success: true,
  message: 'Employees retrieved successfully',
  data: { employees: [employee], pagination: { page: 1, limit: 100, total: 1, totalPages: 1 } },
};

const summaryResponse: DashboardSummaryResponse = {
  success: true,
  message: 'Dashboard summary retrieved successfully',
  data: {
    employeeTotal: 1,
    taskTotal: 25,
    statusCounts: { todo: 12, 'in-progress': 5, completed: 8 },
    priorityCounts: { low: 7, medium: 10, high: 8 },
    overdueTaskCount: 3,
    recentTasks: [],
  },
};

describe('TaskList', () => {
  let fixture: ComponentFixture<TaskList>;
  let getAllTasks: ReturnType<typeof vi.fn>;
  let getAllEmployees: ReturnType<typeof vi.fn>;
  let getSummary: ReturnType<typeof vi.fn>;
  let deleteTask: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getAllTasks = vi.fn().mockReturnValue(of(taskResponse));
    getAllEmployees = vi.fn().mockReturnValue(of(employeeResponse));
    getSummary = vi.fn().mockReturnValue(of(summaryResponse));
    deleteTask = vi.fn().mockReturnValue(of({ success: true, message: 'Task deleted successfully' }));

    await TestBed.configureTestingModule({
      imports: [TaskList],
      providers: [
        provideRouter([]),
        { provide: TaskService, useValue: { getAllTasks, deleteTask } },
        { provide: EmployeeService, useValue: { getAllEmployees } },
        { provide: DashboardService, useValue: { getSummary } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('shows actual summary counts and task details from the APIs', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(getSummary).toHaveBeenCalledTimes(1);
    expect(getAllTasks).toHaveBeenCalledWith(1, 10, undefined, undefined, undefined, 'createdAt', 'desc', undefined);
    expect(element.textContent).toContain('Total Tasks');
    expect(element.textContent).toContain('25');
    expect(element.textContent).toContain('12');
    expect(element.textContent).toContain('In Progress');
    expect(element.textContent).toContain('Completed');
    expect(element.textContent).toContain('Overdue');
    expect(element.textContent).toContain('Review deployment checklist');
    expect(element.textContent).toContain('Avery Morgan');
    expect(element.textContent).toContain('High');
    expect(element.querySelector<HTMLAnchorElement>('.task-title')?.getAttribute('href')).toBe('/tasks/task-1');
  });

  it('combines title search, status, priority and employee filters', async () => {
    const element = fixture.nativeElement as HTMLElement;
    const search = element.querySelector<HTMLInputElement>('#task-search')!;
    search.value = 'deployment';
    search.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 330));
    fixture.detectChanges();
    expect(getAllTasks).toHaveBeenLastCalledWith(1, 10, 'deployment', undefined, undefined, 'createdAt', 'desc', undefined);

    const status = element.querySelector<HTMLSelectElement>('#task-status')!;
    status.value = 'in-progress';
    status.dispatchEvent(new Event('change'));
    const priority = element.querySelector<HTMLSelectElement>('#task-priority')!;
    priority.value = 'high';
    priority.dispatchEvent(new Event('change'));
    const assigned = element.querySelector<HTMLSelectElement>('#task-employee')!;
    expect(Array.from(assigned.options, (option) => option.textContent?.trim())).toContain('Avery Morgan');
    assigned.value = 'employee-1';
    assigned.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(getAllTasks).toHaveBeenLastCalledWith(1, 10, 'deployment', 'in-progress', 'high', 'createdAt', 'desc', 'employee-1');
  });

  it('sorts tasks and fetches the next page from the server', () => {
    getAllTasks.mockImplementation((page: number) => of({
      ...taskResponse,
      data: { ...taskResponse.data, pagination: { ...taskResponse.data.pagination, page } },
    }));
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.task-table th button')!.click();
    fixture.detectChanges();
    expect(getAllTasks).toHaveBeenLastCalledWith(1, 10, undefined, undefined, undefined, 'title', 'asc', undefined);

    element.querySelector<HTMLButtonElement>('.pagination .page-controls button:last-child')!.click();
    fixture.detectChanges();
    expect(getAllTasks).toHaveBeenLastCalledWith(2, 10, undefined, undefined, undefined, 'title', 'asc', undefined);
    expect(element.textContent).toContain('Page 2 of 3');
  });

  it('clears every filter and resets to page one', async () => {
    const element = fixture.nativeElement as HTMLElement;
    const search = element.querySelector<HTMLInputElement>('#task-search')!;
    search.value = 'deploy';
    search.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 320));
    const status = element.querySelector<HTMLSelectElement>('#task-status')!;
    status.value = 'in-progress';
    status.dispatchEvent(new Event('change'));
    element.querySelector<HTMLSelectElement>('#task-priority')!.value = 'high';
    element.querySelector<HTMLSelectElement>('#task-priority')!.dispatchEvent(new Event('change'));
    element.querySelector<HTMLSelectElement>('#task-employee')!.value = 'employee-1';
    element.querySelector<HTMLSelectElement>('#task-employee')!.dispatchEvent(new Event('change'));
    element.querySelector<HTMLButtonElement>('.clear-button')!.click();
    fixture.detectChanges();

    expect(getAllTasks).toHaveBeenLastCalledWith(1, 10, undefined, undefined, undefined, 'createdAt', 'desc', undefined);
  });

  it('uses the reusable dialog and cancels without deleting', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.delete-action')!.click();
    fixture.detectChanges();
    expect(element.querySelector('app-confirmation-dialog')?.textContent).toContain('Review deployment checklist');
    expect(deleteTask).not.toHaveBeenCalled();
    element.querySelector<HTMLButtonElement>('.cancel-button')!.click();
    fixture.detectChanges();
    expect(deleteTask).not.toHaveBeenCalled();
    expect(element.querySelector('app-confirmation-dialog')).toBeNull();
  });

  it('confirms deletion and retries after an API error', () => {
    deleteTask
      .mockReturnValueOnce(throwError(() => new Error('Delete failed')))
      .mockReturnValueOnce(of({ success: true, message: 'Task deleted successfully' }));
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.delete-action')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(deleteTask).toHaveBeenCalledWith('task-1');
    expect(element.querySelector('app-confirmation-dialog')?.textContent).toContain('Unable to delete task');
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(deleteTask).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('Task deleted successfully.');
  });

  it('prevents duplicate delete requests while the API call is pending', () => {
    const deletion = new Subject<{ success: boolean; message: string }>();
    deleteTask.mockReturnValueOnce(deletion);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.delete-action')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    const confirm = element.querySelector<HTMLButtonElement>('.confirm-button')!;
    expect(confirm.disabled).toBe(true);
    confirm.click();
    expect(deleteTask).toHaveBeenCalledTimes(1);
    deletion.error(new Error('Delete failed'));
  });

  it('shows a retry state when task loading fails', async () => {
    getAllTasks.mockReturnValueOnce(throwError(() => new Error('Offline')));
    const retryFixture = TestBed.createComponent(TaskList);
    retryFixture.detectChanges();
    await retryFixture.whenStable();
    retryFixture.detectChanges();
    const element = retryFixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Unable to load tasks');
    element.querySelector<HTMLButtonElement>('.error-feedback .text-button')!.click();
    retryFixture.detectChanges();
    expect(getAllTasks).toHaveBeenCalledTimes(3);
  });

  it('navigates to task details, edit and create pages', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('[aria-label="View task Review deployment checklist"]')!.click();
    element.querySelector<HTMLButtonElement>('[aria-label="Edit task Review deployment checklist"]')!.click();
    element.querySelector<HTMLButtonElement>('.heading-actions .primary-button')!.click();
    expect(navigate).toHaveBeenNthCalledWith(1, ['/tasks', 'task-1']);
    expect(navigate).toHaveBeenNthCalledWith(2, ['/tasks', 'task-1', 'edit']);
    expect(navigate).toHaveBeenNthCalledWith(3, ['/tasks/new']);
  });
});
