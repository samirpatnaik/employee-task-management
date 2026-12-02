import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { EmployeeForm } from './employee-form';
import { EmployeeService } from '../../services/employee.service';
import { Employee, EmployeeDetailsResponse } from '../../models/employee.model';

const employee: Employee = {
  _id: 'employee-1',
  name: 'Avery Morgan',
  email: 'avery@example.test',
  department: 'Engineering',
  designation: 'Engineer',
  status: 'active',
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
};

const employeeResponse: EmployeeDetailsResponse = {
  success: true,
  message: 'Employee retrieved successfully',
  data: employee,
};

describe('EmployeeForm', () => {
  let fixture: ComponentFixture<EmployeeForm>;
  let getEmployeeById: ReturnType<typeof vi.fn>;
  let createEmployee: ReturnType<typeof vi.fn>;
  let updateEmployee: ReturnType<typeof vi.fn>;
  let service: { getEmployeeById: typeof getEmployeeById; createEmployee: typeof createEmployee; updateEmployee: typeof updateEmployee };

  beforeEach(async () => {
    getEmployeeById = vi.fn().mockReturnValue(of(employeeResponse));
    createEmployee = vi.fn().mockReturnValue(of(employeeResponse));
    updateEmployee = vi.fn().mockReturnValue(of(employeeResponse));
    service = { getEmployeeById, createEmployee, updateEmployee };

    await TestBed.configureTestingModule({
      imports: [EmployeeForm],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
        { provide: EmployeeService, useValue: service },
      ],
    }).compileComponents();
  });

  function createFixture(): void {
    fixture = TestBed.createComponent(EmployeeForm);
    fixture.detectChanges();
  }

  function fillRequiredFields(element: HTMLElement): void {
    const values: Record<string, string> = {
      name: 'Avery Morgan',
      email: 'avery@example.test',
      department: 'Engineering',
      designation: 'Engineer',
    };
    for (const [id, value] of Object.entries(values)) {
      const input = element.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
  }

  it('renders the Add Employee form and displays required validation on submit', async () => {
    createFixture();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Add Employee');
    expect(element.querySelector('#name')).toBeTruthy();
    expect(element.querySelector('#phone')?.getAttribute('type')).toBe('tel');

    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(element.textContent).toContain('Full name is required.');
    expect(element.textContent).toContain('Email address is required.');
    expect(element.textContent).toContain('Department is required.');
    expect(element.textContent).toContain('Designation is required.');
    expect(createEmployee).not.toHaveBeenCalled();
  });

  it('creates an employee with the existing create API and navigates with confirmation', async () => {
    createFixture();
    await fixture.whenStable();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;
    fillRequiredFields(element);
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(createEmployee).toHaveBeenCalledWith({
      name: 'Avery Morgan',
      email: 'avery@example.test',
      department: 'Engineering',
      designation: 'Engineer',
    });
    expect(navigate).toHaveBeenCalledWith(['/employees'], { state: { employeeCreated: true } });
  });

  it('rejects whitespace-only required values and trims submitted employee strings', async () => {
    createFixture();
    await fixture.whenStable();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;
    fillRequiredFields(element);
    const name = element.querySelector<HTMLInputElement>('#name')!;
    name.value = '   ';
    name.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(createEmployee).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Full name is required.');

    name.value = '  Avery Morgan  ';
    name.dispatchEvent(new Event('input'));
    element.querySelector<HTMLInputElement>('#department')!.value = '  Engineering  ';
    element.querySelector<HTMLInputElement>('#department')!.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(createEmployee).toHaveBeenCalledWith(expect.objectContaining({ name: 'Avery Morgan', department: 'Engineering' }));
    expect(name.value).toBe('  Avery Morgan  ');
    expect(navigate).toHaveBeenCalled();
  });

  it('loads edit values, exposes status, and submits only changed fields', async () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { paramMap: convertToParamMap({ id: 'employee-1' }) } },
    });
    createFixture();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(getEmployeeById).toHaveBeenCalledWith('employee-1');
    expect(element.querySelector('h1')?.textContent).toContain('Edit Employee');
    expect(element.querySelector<HTMLInputElement>('#name')?.value).toBe('Avery Morgan');
    expect(element.querySelector<HTMLSelectElement>('#status')?.value).toBe('active');

    const name = element.querySelector<HTMLInputElement>('#name')!;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    name.value = 'Avery Morgan Lee';
    name.dispatchEvent(new Event('input'));
    element.querySelector<HTMLSelectElement>('#status')!.value = 'inactive';
    element.querySelector<HTMLSelectElement>('#status')!.dispatchEvent(new Event('change'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(updateEmployee).toHaveBeenCalledWith('employee-1', { name: 'Avery Morgan Lee', status: 'inactive' });
    expect(navigate).toHaveBeenCalledWith(['/employees', 'employee-1'], { state: { employeeUpdated: true } });
  });

  it('does not request an update when normalized form values are unchanged', async () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { paramMap: convertToParamMap({ id: 'employee-1' }) } },
    });
    createFixture();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(updateEmployee).not.toHaveBeenCalled();
    expect(element.textContent).toContain('No changes to save.');
  });

  it('retains form values and shows server validation errors after a failed create', async () => {
    createEmployee.mockReturnValueOnce(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { message: 'Validation failed', errors: [{ field: 'email', message: 'Email is already in use.' }] },
    })));
    createFixture();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    fillRequiredFields(element);
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element.textContent).toContain('Validation failed');
    expect(element.textContent).toContain('Email is already in use.');
    expect(element.querySelector<HTMLInputElement>('#name')?.value).toBe('Avery Morgan');
  });

  it('shows loading and supports retry when edit data cannot be loaded', async () => {
    const loadRequest = new Subject<EmployeeDetailsResponse>();
    getEmployeeById
      .mockReturnValueOnce(throwError(() => new Error('Offline')))
      .mockReturnValueOnce(loadRequest);
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { paramMap: convertToParamMap({ id: 'employee-1' }) } },
    });
    createFixture();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Unable to load employee details');
    element.querySelector<HTMLButtonElement>('.primary-button')!.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Loading employee details');
    loadRequest.next(employeeResponse);
    loadRequest.complete();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector<HTMLInputElement>('#name')?.value).toBe('Avery Morgan');
  });

  it('cancels create and edit back to the appropriate route', async () => {
    createFixture();
    await fixture.whenStable();
    const createNavigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.secondary-button')!.click();
    expect(createNavigate).toHaveBeenCalledWith(['/employees']);
  });

  it('returns from edit mode to the matching employee profile when cancelled', async () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { paramMap: convertToParamMap({ id: 'employee-1' }) } },
    });
    createFixture();
    await fixture.whenStable();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.secondary-button')!.click();
    expect(navigate).toHaveBeenCalledWith(['/employees', 'employee-1']);
  });

  it('uses the breadcrumb to navigate to the employee directory', async () => {
    createFixture();
    await fixture.whenStable();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.back-link')!.click();
    expect(navigate).toHaveBeenCalledWith(['/employees']);
  });
});
