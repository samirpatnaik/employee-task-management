import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { EmployeeListResponse } from '../../../employees/models/employee.model';
import { EmployeeService } from '../../../employees/services/employee.service';
import { TaskDetailResponse } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { TaskForm } from './task-form';

const employeeId = '64b7f56a3c9d2e1a8b7c6d50';
const assignedEmployee = {
  _id: employeeId,
  name: 'Avery Morgan',
  email: 'avery@example.test',
  department: 'Engineering',
  designation: 'Engineer',
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};
const anotherEmployee = { ...assignedEmployee, _id: '64b7f56a3c9d2e1a8b7c6d51', name: 'Jordan Lee' };
const employeesResponse: EmployeeListResponse = {
  success: true,
  message: 'Employees retrieved successfully',
  data: { employees: [assignedEmployee, anotherEmployee], pagination: { page: 1, limit: 20, total: 2, totalPages: 1 } },
};
const task = {
  _id: 'task-1',
  title: 'Prepare release checklist',
  description: 'Review every release step before deployment.',
  status: 'in-progress' as const,
  priority: 'high' as const,
  dueDate: '2026-12-31T23:30:00.000Z',
  employeeId: { _id: employeeId, name: assignedEmployee.name, email: assignedEmployee.email, department: assignedEmployee.department },
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-02T00:00:00.000Z',
};
const taskResponse: TaskDetailResponse = { success: true, message: 'Task retrieved', data: task };

describe('TaskForm', () => {
  let fixture: ComponentFixture<TaskForm>;
  let getAllEmployees: ReturnType<typeof vi.fn>;
  let getTaskById: ReturnType<typeof vi.fn>;
  let createTask: ReturnType<typeof vi.fn>;
  let updateTask: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;
  let editMode = false;

  beforeEach(async () => {
    editMode = false;
    getAllEmployees = vi.fn().mockReturnValue(of(employeesResponse));
    getTaskById = vi.fn().mockReturnValue(of(taskResponse));
    createTask = vi.fn().mockReturnValue(of({ success: true, message: 'Created', data: { ...task, _id: 'task-new' } }));
    updateTask = vi.fn().mockReturnValue(of(taskResponse));
    navigate = vi.fn().mockResolvedValue(true);
    await TestBed.configureTestingModule({
      imports: [TaskForm],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => editMode ? 'task-1' : null } } } },
        { provide: Router, useValue: { navigate } },
        { provide: EmployeeService, useValue: { getAllEmployees } },
        { provide: TaskService, useValue: { getTaskById, createTask, updateTask } },
      ],
    }).compileComponents();
    await createFixture();
  });

  async function createFixture() {
    fixture = TestBed.createComponent(TaskForm);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function setField(selector: string, value: string, event: string): void {
    const control = fixture.nativeElement.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    control.value = value;
    control.dispatchEvent(new Event(event, { bubbles: true }));
    fixture.detectChanges();
  }

  function openEmployeeSelector(): void {
    const trigger = fixture.nativeElement.querySelector('#employeeId') as HTMLButtonElement;
    if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
    fixture.detectChanges();
  }

  function chooseEmployee(name = assignedEmployee.name): void {
    openEmployeeSelector();
    const element = fixture.nativeElement as HTMLElement;
    const option = Array.from(element.querySelectorAll<HTMLElement>('.employee-options [role="option"]'))
      .find((candidate) => candidate.textContent?.includes(name));
    if (!option) throw new Error(`Employee option ${name} was not found`);
    option.click();
    fixture.detectChanges();
  }

  function submit(): void {
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('loads employee choices on demand and keeps the create status default without exposing status controls', async () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(getAllEmployees).not.toHaveBeenCalled();
    openEmployeeSelector();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getAllEmployees).toHaveBeenCalledWith(1, 20, undefined, undefined, undefined, 'name', 'asc');
    expect(element.querySelector('.employee-options')?.textContent).toContain('Avery Morgan');
    expect(element.querySelector('.employee-options')?.textContent).toContain('avery@example.test');
    expect(element.querySelector('.employee-options')?.textContent).toContain('Engineering');
    expect(element.querySelector('#status')).toBeNull();
    expect(element.querySelector('#priority')?.getAttribute('value')).not.toBe('');
  });

  it('searches employees through the existing API and displays no-match feedback', async () => {
    getAllEmployees.mockImplementation((_page: number, _limit: number, search?: string) => of({
      ...employeesResponse,
      data: {
        employees: search ? [] : [assignedEmployee],
        pagination: { page: 1, limit: 20, total: search ? 0 : 1, totalPages: search ? 0 : 1 },
      },
    }));
    openEmployeeSelector();
    setField('#employee-search', 'nobody@example.test', 'input');
    await new Promise((resolve) => setTimeout(resolve, 320));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getAllEmployees).toHaveBeenLastCalledWith(1, 20, 'nobody@example.test', undefined, undefined, 'name', 'asc');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No employees match your search.');
  });

  it('loads further employee pages without duplicates', async () => {
    getAllEmployees.mockImplementation((page: number) => of({
      ...employeesResponse,
      data: {
        employees: page === 1 ? [assignedEmployee] : [anotherEmployee],
        pagination: { page, limit: 20, total: 21, totalPages: 2 },
      },
    }));
    openEmployeeSelector();
    await fixture.whenStable();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.load-more-employees') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getAllEmployees).toHaveBeenLastCalledWith(2, 20, undefined, undefined, undefined, 'name', 'asc');
    expect(fixture.nativeElement.querySelectorAll('.employee-options [role="option"]')).toHaveLength(2);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Jordan Lee');
  });

  it('supports keyboard selection and closes after selecting an employee', async () => {
    const trigger = fixture.nativeElement.querySelector('#employeeId') as HTMLButtonElement;
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const search = fixture.nativeElement.querySelector('#employee-search') as HTMLInputElement;
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    expect(search.getAttribute('aria-activedescendant')).toBe('employee-option-0');
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#employeeId') as HTMLButtonElement).getAttribute('aria-expanded')).toBe('false');
    expect((fixture.nativeElement.querySelector('#employeeId') as HTMLButtonElement).textContent).toContain('Avery Morgan');
  });

  it('submits create data with the employee ID and a UTC ISO due date', () => {
    setField('#title', '  Prepare quarterly release  ', 'input');
    setField('#description', '  Confirm release readiness and deployment steps.  ', 'input');
    setField('#priority', 'high', 'change');
    chooseEmployee();
    setField('#dueDate', '2026-12-30', 'input');
    const titleInput = fixture.nativeElement.querySelector('#title') as HTMLInputElement;
    expect(titleInput.value).toBe('  Prepare quarterly release  ');
    submit();

    expect(createTask).toHaveBeenCalledWith({
      title: 'Prepare quarterly release',
      description: 'Confirm release readiness and deployment steps.',
      priority: 'high',
      employeeId,
      dueDate: '2026-12-30T00:00:00.000Z',
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Task created successfully.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('View Task');
  });

  it('shows validation errors for required fields without submitting', () => {
    submit();
    const element = fixture.nativeElement as HTMLElement;
    expect(createTask).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Task title is required.');
    expect(element.textContent).toContain('Description is required.');
    expect(element.textContent).toContain('Select an employee.');
  });

  it('rejects whitespace-only task titles and descriptions', () => {
    setField('#title', '   ', 'input');
    setField('#description', '   ', 'input');
    chooseEmployee();
    submit();
    expect(createTask).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Task title is required.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Description is required.');
  });

  it('loads edit values and preserves the current assignment even when it is outside the loaded employee page', async () => {
    editMode = true;
    getAllEmployees.mockReturnValue(of({
      ...employeesResponse,
      data: { ...employeesResponse.data, employees: [anotherEmployee] },
    }));
    fixture.destroy();
    await createFixture();
    const element = fixture.nativeElement as HTMLElement;
    expect(getTaskById).toHaveBeenCalledWith('task-1');
    expect((element.querySelector('#title') as HTMLInputElement).value).toBe(task.title);
    expect((element.querySelector('#dueDate') as HTMLInputElement).value).toBe('2026-12-31');
    expect(element.querySelector('#employeeId')?.textContent).toContain('Avery Morgan');
    openEmployeeSelector();
    expect(element.querySelector('.selected-employee-note')?.textContent).toContain('Avery Morgan');
    expect(element.querySelector('.employee-options')?.textContent).toContain('Jordan Lee');
    expect(element.querySelector('#status')).toBeTruthy();
    expect((element.querySelector('#status') as HTMLSelectElement).value).toBe('in-progress');
  });

  it('updates only changed edit fields and does not shift an unchanged due date', async () => {
    editMode = true;
    fixture.destroy();
    await createFixture();
    setField('#status', 'completed', 'change');
    submit();
    expect(updateTask).toHaveBeenCalledWith('task-1', { status: 'completed' });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Task updated successfully.');
  });

  it('serializes a changed edit due date at UTC midnight', async () => {
    editMode = true;
    fixture.destroy();
    await createFixture();
    setField('#dueDate', '2027-01-02', 'input');
    submit();
    expect(updateTask).toHaveBeenCalledWith('task-1', { dueDate: '2027-01-02T00:00:00.000Z' });
  });

  it('keeps entered values after an API submission error', () => {
    createTask.mockReturnValue(throwError(() => new HttpErrorResponse({ error: { message: 'The task could not be saved.' }, status: 400 })));
    setField('#title', 'Prepare quarterly release', 'input');
    setField('#description', 'Confirm release readiness and deployment steps.', 'input');
    chooseEmployee();
    submit();
    expect((fixture.nativeElement.querySelector('#title') as HTMLInputElement).value).toBe('Prepare quarterly release');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('The task could not be saved.');
  });

  it('prevents duplicate submissions while the create request is pending', () => {
    const pending = new Subject<TaskDetailResponse>();
    createTask.mockReturnValue(pending);
    setField('#title', 'Prepare quarterly release', 'input');
    setField('#description', 'Confirm release readiness and deployment steps.', 'input');
    chooseEmployee();
    submit();
    submit();
    expect(createTask).toHaveBeenCalledTimes(1);
    pending.next({ ...taskResponse, data: { ...task, _id: 'task-new' } });
    pending.complete();
  });

  it('routes back to the task list from the header and to task details on edit cancel', async () => {
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.back-link') as HTMLButtonElement).click();
    expect(navigate).toHaveBeenCalledWith(['/tasks']);

    editMode = true;
    fixture.destroy();
    navigate.mockClear();
    await createFixture();
    (fixture.nativeElement.querySelector('.secondary-button') as HTMLButtonElement).click();
    expect(navigate).toHaveBeenCalledWith(['/tasks', 'task-1']);
  });
});
