import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { EmployeeDetails } from './employee-details';
import { EmployeeService } from '../../services/employee.service';
import { EmployeeDetailsResponse } from '../../models/employee.model';
import { TaskService } from '../../../tasks/services/task.service';
import { TaskListResponse } from '../../../tasks/models/task.model';

const employeeResponse: EmployeeDetailsResponse = {
  success: true,
  message: 'Employee retrieved successfully',
  data: {
    _id: 'employee-1',
    name: 'Avery Morgan',
    email: 'avery@example.test',
    phone: '+1 555 0100',
    department: 'Engineering',
    designation: 'Engineer',
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
  },
};

const taskResponse: TaskListResponse = {
  success: true,
  message: 'Tasks retrieved successfully',
  data: {
    tasks: [{
      _id: 'task-1',
      title: 'Review deployment checklist',
      description: 'Review the checklist before deployment.',
      status: 'in-progress',
      priority: 'high',
      dueDate: '2026-12-20T00:00:00.000Z',
      employeeId: { _id: 'employee-1', name: 'Avery Morgan', email: 'avery@example.test', department: 'Engineering' },
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-10T10:00:00.000Z',
    }],
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  },
};

describe('EmployeeDetails', () => {
  let fixture: ComponentFixture<EmployeeDetails>;
  let getEmployeeById: ReturnType<typeof vi.fn>;
  let deleteEmployee: ReturnType<typeof vi.fn>;
  let getAllTasks: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getEmployeeById = vi.fn().mockReturnValue(of(employeeResponse));
    deleteEmployee = vi.fn().mockReturnValue(of({ success: true, message: 'Deleted', data: employeeResponse.data }));
    getAllTasks = vi.fn().mockReturnValue(of(taskResponse));

    await TestBed.configureTestingModule({
      imports: [EmployeeDetails],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'employee-1' })) } },
        { provide: EmployeeService, useValue: { getEmployeeById, deleteEmployee } },
        { provide: TaskService, useValue: { getAllTasks } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EmployeeDetails);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('renders employee profile data and its assigned tasks from the APIs', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Avery Morgan');
    expect(element.textContent).toContain('AM');
    expect(element.textContent).toContain('Engineer');
    expect(element.textContent).toContain('Engineering');
    expect(element.textContent).toContain('avery@example.test');
    expect(element.textContent).toContain('+1 555 0100');
    expect(element.textContent).toContain('Active');
    expect(element.textContent).toContain('Record created');
    expect(element.textContent).toContain('Review deployment checklist');
    expect(element.textContent).toContain('In progress');
    expect(element.textContent).toContain('high priority');
    expect(getAllTasks).toHaveBeenCalledWith(1, 10, undefined, undefined, undefined, 'updatedAt', 'desc', 'employee-1');
    expect(element.querySelector<HTMLAnchorElement>('.task-row')?.getAttribute('href')).toBe('/tasks/task-1');
  });

  it('hides optional phone information when no phone number is available', async () => {
    getEmployeeById.mockReturnValueOnce(of({
      ...employeeResponse,
      data: { ...employeeResponse.data, phone: undefined },
    }));
    const optionalFixture = TestBed.createComponent(EmployeeDetails);
    optionalFixture.detectChanges();
    await optionalFixture.whenStable();
    optionalFixture.detectChanges();
    expect((optionalFixture.nativeElement as HTMLElement).textContent).not.toContain('Phone number');
  });

  it('retries a failed employee request', async () => {
    getEmployeeById
      .mockReturnValueOnce(throwError(() => new Error('Unavailable')))
      .mockReturnValue(of(employeeResponse));
    const retryFixture = TestBed.createComponent(EmployeeDetails);
    retryFixture.detectChanges();
    await retryFixture.whenStable();
    retryFixture.detectChanges();
    const element = retryFixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Employee details unavailable');
    element.querySelector<HTMLButtonElement>('.primary-button')!.click();
    await retryFixture.whenStable();
    retryFixture.detectChanges();
    expect(element.textContent).toContain('Avery Morgan');
  });

  it('shows a not-found state for a missing employee', async () => {
    getEmployeeById.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
    const missingFixture = TestBed.createComponent(EmployeeDetails);
    missingFixture.detectChanges();
    await missingFixture.whenStable();
    missingFixture.detectChanges();
    expect((missingFixture.nativeElement as HTMLElement).textContent).toContain('Employee not found');
  });

  it('opens a custom confirmation and deletes only after confirm', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.danger-button')!.click();
    fixture.detectChanges();
    expect(element.querySelector('app-confirmation-dialog')?.textContent).toContain('Avery Morgan');
    expect(deleteEmployee).not.toHaveBeenCalled();
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(deleteEmployee).toHaveBeenCalledWith('employee-1');
    expect(navigate).toHaveBeenCalledWith(['/employees'], { state: { employeeDeleted: true } });
  });

  it('cancels detail-page deletion without an API request', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.danger-button')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.cancel-button')!.click();
    fixture.detectChanges();
    expect(deleteEmployee).not.toHaveBeenCalled();
    expect(element.querySelector('app-confirmation-dialog')).toBeNull();
  });

  it('disables repeat confirmation while employee deletion is pending', () => {
    const deletion = new Subject<{ success: boolean; message: string; data: typeof employeeResponse.data }>();
    deleteEmployee.mockReturnValueOnce(deletion);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.danger-button')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    const confirmButton = element.querySelector<HTMLButtonElement>('.confirm-button')!;
    expect(confirmButton.disabled).toBe(true);
    confirmButton.click();
    expect(deleteEmployee).toHaveBeenCalledTimes(1);
    deletion.error(new Error('Unable to delete'));
    fixture.detectChanges();
    expect(element.querySelector('app-confirmation-dialog')?.textContent).toContain('Failed to delete employee');
    expect(element.querySelector<HTMLButtonElement>('.confirm-button')?.disabled).toBe(false);
  });

  it('keeps the detail confirmation open after failure and allows retry', () => {
    deleteEmployee
      .mockReturnValueOnce(throwError(() => new Error('Delete failed')))
      .mockReturnValueOnce(of({ success: true, message: 'Deleted', data: employeeResponse.data }));
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.danger-button')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(element.querySelector('app-confirmation-dialog')?.textContent).toContain('Failed to delete employee');
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(deleteEmployee).toHaveBeenCalledTimes(2);
  });

  it('preserves back and edit navigation', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.back-link')!.click();
    element.querySelector<HTMLButtonElement>('.primary-button')!.click();
    expect(navigate).toHaveBeenNthCalledWith(1, ['/employees']);
    expect(navigate).toHaveBeenNthCalledWith(2, ['/employees', 'employee-1', 'edit']);
  });

  it('shows the empty assigned-tasks state', async () => {
    getAllTasks.mockReturnValueOnce(of({
      ...taskResponse,
      data: {
        tasks: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      },
    }));
    const emptyFixture = TestBed.createComponent(EmployeeDetails);
    emptyFixture.detectChanges();
    await emptyFixture.whenStable();
    emptyFixture.detectChanges();
    expect((emptyFixture.nativeElement as HTMLElement).textContent).toContain('No assigned tasks');
  });

  it('retries a failed assigned-task request', async () => {
    getAllTasks
      .mockReturnValueOnce(throwError(() => new Error('Tasks unavailable')))
      .mockReturnValue(of(taskResponse));
    const taskRetryFixture = TestBed.createComponent(EmployeeDetails);
    taskRetryFixture.detectChanges();
    await taskRetryFixture.whenStable();
    taskRetryFixture.detectChanges();
    const element = taskRetryFixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Unable to load assigned tasks');
    element.querySelector<HTMLButtonElement>('.text-button')!.click();
    await taskRetryFixture.whenStable();
    taskRetryFixture.detectChanges();
    expect(element.textContent).toContain('Review deployment checklist');
  });
});
