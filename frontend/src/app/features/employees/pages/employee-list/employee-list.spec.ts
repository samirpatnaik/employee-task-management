import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { EmployeeList } from './employee-list';
import { EmployeeListResponse } from '../../models/employee.model';
import { EmployeeService } from '../../services/employee.service';

const employee = {
  _id: 'employee-1',
  name: 'Avery Morgan',
  email: 'avery@example.test',
  phone: '+1 555 0100',
  department: 'Engineering',
  designation: 'Engineer',
  status: 'active' as const,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
};

const response: EmployeeListResponse = {
  success: true,
  message: 'Employees retrieved successfully',
  data: {
    employees: [employee],
    pagination: { page: 1, limit: 10, total: 21, totalPages: 3 },
  },
};

describe('EmployeeList', () => {
  let fixture: ComponentFixture<EmployeeList>;
  let getAllEmployees: ReturnType<typeof vi.fn>;
  let getDepartments: ReturnType<typeof vi.fn>;
  let deleteEmployee: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getAllEmployees = vi.fn().mockReturnValue(of(response));
    getDepartments = vi.fn().mockReturnValue(of({
      success: true,
      message: 'Employee departments retrieved successfully',
      data: ['Engineering', 'People'],
    }));
    deleteEmployee = vi.fn().mockReturnValue(of({ success: true, message: 'Deleted', data: employee }));

    await TestBed.configureTestingModule({
      imports: [EmployeeList],
      providers: [
        provideRouter([]),
        {
          provide: EmployeeService,
          useValue: { getAllEmployees, getDepartments, deleteEmployee },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EmployeeList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads a server paginated list and displays employee details and total', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(getAllEmployees).toHaveBeenCalledWith(1, 10, undefined, undefined, undefined, 'createdAt', 'desc');
    expect(element.textContent).toContain('Avery Morgan');
    expect(element.textContent).toContain('avery@example.test');
    expect(element.textContent).toContain('Engineering');
    expect(element.textContent).toContain('Engineer');
    expect(element.textContent).toContain('Showing 1–10 of 21 employees');
    expect(element.textContent).toContain('Page 1 of 3');
  });

  it('sends search and department filters to the list endpoint', async () => {
    const element = fixture.nativeElement as HTMLElement;
    const search = element.querySelector<HTMLInputElement>('#employee-search')!;
    search.value = 'Avery';
    search.dispatchEvent(new Event('input'));
    const department = element.querySelector<HTMLSelectElement>('#employee-department')!;
    department.value = 'Engineering';
    department.dispatchEvent(new Event('change'));
    await new Promise((resolve) => setTimeout(resolve, 300));
    fixture.detectChanges();

    expect(getAllEmployees).toHaveBeenLastCalledWith(1, 10, 'Avery', undefined, 'Engineering', 'createdAt', 'desc');
    expect(Array.from(element.querySelectorAll('#employee-department option'), (option) => option.textContent?.trim())).toContain('People');
  });

  it('supports sortable columns and server pagination', async () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.sort-button')!.click();
    await new Promise((resolve) => setTimeout(resolve, 280));
    fixture.detectChanges();
    expect(getAllEmployees).toHaveBeenLastCalledWith(1, 10, undefined, undefined, undefined, 'name', 'asc');

    element.querySelector<HTMLButtonElement>('.next-button')!.click();
    await new Promise((resolve) => setTimeout(resolve, 280));
    fixture.detectChanges();
    expect(getAllEmployees).toHaveBeenLastCalledWith(2, 10, undefined, undefined, undefined, 'name', 'asc');
    expect(element.textContent).toContain('Page 2 of 3');
  });

  it('shows a retry action when the employee list request fails', async () => {
    getAllEmployees.mockReturnValueOnce(throwError(() => new Error('Unavailable')));
    const retryFixture = TestBed.createComponent(EmployeeList);
    retryFixture.detectChanges();
    await retryFixture.whenStable();
    retryFixture.detectChanges();

    const element = retryFixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Unable to load employees');
    expect(element.textContent).toContain('Try again');
    getAllEmployees.mockReturnValue(of(response));
    element.querySelector<HTMLButtonElement>('.retry-button')!.click();
    await retryFixture.whenStable();
    retryFixture.detectChanges();
    expect(element.textContent).toContain('Avery Morgan');
  });

  it('preserves view and edit navigation', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.actions-cell button');
    buttons[0].click();
    buttons[1].click();
    expect(navigate).toHaveBeenNthCalledWith(1, ['/employees', 'employee-1']);
    expect(navigate).toHaveBeenNthCalledWith(2, ['/employees', 'employee-1', 'edit']);
  });

  it('opens a custom confirmation, then deletes and shows success feedback', () => {
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Delete employee Avery Morgan"]')!;
    button.click();
    fixture.detectChanges();
    const modal = (fixture.nativeElement as HTMLElement).querySelector('app-confirmation-dialog')!;
    expect(modal.textContent).toContain('Avery Morgan');
    expect(deleteEmployee).not.toHaveBeenCalled();
    modal.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(deleteEmployee).toHaveBeenCalledWith('employee-1');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Employee deleted successfully.');
  });

  it('cancels employee deletion without calling the API', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('[aria-label="Delete employee Avery Morgan"]')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.cancel-button')!.click();
    fixture.detectChanges();
    expect(deleteEmployee).not.toHaveBeenCalled();
    expect(element.querySelector('app-confirmation-dialog')).toBeNull();
  });

  it('disables repeat confirmation while an employee deletion is pending', () => {
    const deletion = new Subject<{ success: boolean; message: string; data: typeof employee }>();
    deleteEmployee.mockReturnValueOnce(deletion);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('[aria-label="Delete employee Avery Morgan"]')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    const confirmButton = element.querySelector<HTMLButtonElement>('.confirm-button')!;
    expect(confirmButton.disabled).toBe(true);
    confirmButton.click();
    expect(deleteEmployee).toHaveBeenCalledTimes(1);
    deletion.error(new Error('Unable to delete'));
    fixture.detectChanges();
    expect(element.querySelector('app-confirmation-dialog')?.textContent).toContain('Unable to delete employee');
    expect(element.querySelector<HTMLButtonElement>('.confirm-button')?.disabled).toBe(false);
  });

  it('keeps the modal open after a deletion error and allows retry', () => {
    deleteEmployee
      .mockReturnValueOnce(throwError(() => new Error('Delete failed')))
      .mockReturnValueOnce(of({ success: true, message: 'Deleted', data: employee }));
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('[aria-label="Delete employee Avery Morgan"]')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(element.querySelector('app-confirmation-dialog')?.textContent).toContain('Unable to delete employee');
    element.querySelector<HTMLButtonElement>('.confirm-button')!.click();
    fixture.detectChanges();
    expect(deleteEmployee).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('Employee deleted successfully.');
  });

  it('distinguishes a genuinely empty directory from an empty filtered result', async () => {
    const emptyResponse: EmployeeListResponse = {
      ...response,
      data: {
        employees: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      },
    };
    getAllEmployees.mockReturnValue(of(emptyResponse));
    const emptyFixture = TestBed.createComponent(EmployeeList);
    emptyFixture.detectChanges();
    await emptyFixture.whenStable();
    emptyFixture.detectChanges();

    const emptyElement = emptyFixture.nativeElement as HTMLElement;
    expect(emptyElement.textContent).toContain('No employees yet');
    emptyElement.querySelector<HTMLInputElement>('#employee-search')!.value = 'missing';
    emptyElement.querySelector<HTMLInputElement>('#employee-search')!.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 280));
    emptyFixture.detectChanges();
    expect(emptyElement.textContent).toContain('No employees match these filters');
  });
});
