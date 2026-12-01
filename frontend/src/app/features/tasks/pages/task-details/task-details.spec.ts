import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EmployeeService } from '../../../employees/services/employee.service';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { TaskDetails } from './task-details';

const employee = {
  _id: 'employee-1',
  name: 'Avery Morgan',
  email: 'avery@example.test',
  department: 'Engineering',
  designation: 'Senior Engineer',
  status: 'active' as const,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
};

const task: Task = {
  _id: 'task-1',
  title: 'Prepare release checklist',
  description: 'Review the release plan and confirm each deployment step.',
  status: 'in-progress',
  priority: 'high',
  dueDate: '2020-05-01T00:00:00.000Z',
  employeeId: { _id: employee._id, name: employee.name, email: employee.email, department: employee.department },
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-10T10:00:00.000Z',
};

describe('TaskDetails', () => {
  let component: TaskDetails;
  let fixture: ComponentFixture<TaskDetails>;
  let deleteTask: ReturnType<typeof vi.fn>;
  let getTaskById: ReturnType<typeof vi.fn>;
  let getEmployeeById: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    deleteTask = vi.fn().mockReturnValue(of({ success: true }));
    getTaskById = vi.fn().mockReturnValue(of({ data: task }));
    getEmployeeById = vi.fn().mockReturnValue(of({ data: employee }));
    await TestBed.configureTestingModule({
      imports: [TaskDetails],
      providers: [
        provideRouter([{ path: 'tasks', children: [] }, { path: 'employees/:id', children: [] }]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'task-1' })) } },
        { provide: TaskService, useValue: { getTaskById, deleteTask } },
        { provide: EmployeeService, useValue: { getEmployeeById } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskDetails);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads task and assigned employee details from the APIs', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(getTaskById).toHaveBeenCalledWith('task-1');
    expect(getEmployeeById).toHaveBeenCalledWith('employee-1');
    expect(element.querySelector('h1')?.textContent).toContain('Prepare release checklist');
    expect(element.textContent).toContain('In Progress');
    expect(element.textContent).toContain('High priority');
    expect(element.textContent).toContain('Senior Engineer');
    expect(element.textContent).toContain('Engineering');
    expect(element.textContent).toContain('Overdue');
    expect(element.querySelector('a[href="/employees/employee-1"]')).toBeTruthy();
  });

  it('handles an unassigned task and missing description or due date', async () => {
    getEmployeeById.mockClear();
    getTaskById.mockReturnValue(of({ data: { ...task, description: '', dueDate: null, employeeId: null } }));
    fixture.destroy();
    fixture = TestBed.createComponent(TaskDetails);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('No description has been provided.');
    expect(element.textContent).toContain('Unassigned');
    expect(element.textContent).toContain('Not set');
    expect(getEmployeeById).not.toHaveBeenCalled();
  });

  it('shows the not-found state for a missing task', async () => {
    getTaskById.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    component.retryTaskDetails();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Task not found');
  });

  it('opens the confirmation dialog and cancellation does not delete', () => {
    component.onDeleteTask();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-confirmation-dialog')).toBeTruthy();

    component.onCancelDelete();
    fixture.detectChanges();
    expect(deleteTask).not.toHaveBeenCalled();
    expect(component.deleteDialogOpen()).toBe(false);
  });

  it('deletes only after confirmation', () => {
    component.onDeleteTask();
    component.onConfirmDelete();
    expect(deleteTask).toHaveBeenCalledWith('task-1');
  });
});
