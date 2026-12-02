import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { EmployeeService } from './employee.service';
import { environment } from '../../../../environments/environment';
import { EmployeeDetailsResponse, EmployeeListResponse } from '../models/employee.model';

describe('EmployeeService', () => {
  let service: EmployeeService;
  let http: HttpTestingController;
  const baseUrl = `${environment.apiBaseUrl}/employees`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EmployeeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('builds list query parameters for pagination, search, filters, and sorting', () => {
    let received: EmployeeListResponse | undefined;
    service.getAllEmployees(3, 25, 'Ada', 'active', 'Research', 'name', 'asc').subscribe((response) => received = response);
    const request = http.expectOne((req) => req.url === baseUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys().sort()).toEqual(['department', 'limit', 'page', 'search', 'sortBy', 'sortOrder', 'status']);
    expect(request.request.params.get('page')).toBe('3');
    expect(request.request.params.get('limit')).toBe('25');
    expect(request.request.params.get('search')).toBe('Ada');
    expect(request.request.params.get('status')).toBe('active');
    expect(request.request.params.get('department')).toBe('Research');
    expect(request.request.params.get('sortBy')).toBe('name');
    expect(request.request.params.get('sortOrder')).toBe('asc');
    const response = { success: true, data: { employees: [], pagination: { page: 3, limit: 25, total: 0, totalPages: 0 } }, message: 'ok' } satisfies EmployeeListResponse;
    request.flush(response);
    expect(received).toEqual(response);
  });

  it('calls department and detail endpoints and sends create/update bodies', () => {
    service.getDepartments().subscribe();
    http.expectOne(`${baseUrl}/departments`).flush({ success: true, message: 'ok', data: ['Research'] });

    service.getEmployeeById('e-1').subscribe();
    const detail = http.expectOne(`${baseUrl}/e-1`);
    expect(detail.request.method).toBe('GET');
    detail.flush({ success: true, message: 'ok', data: { _id: 'e-1' } } as EmployeeDetailsResponse);

    const createBody = { name: 'Ada', email: 'ada@example.com', department: 'Research', designation: 'Engineer' };
    service.createEmployee(createBody).subscribe();
    const create = http.expectOne(baseUrl);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(createBody);
    create.flush({ success: true, message: 'ok', data: { _id: 'e-1', ...createBody, status: 'active', createdAt: '', updatedAt: '' } } satisfies EmployeeDetailsResponse);

    service.updateEmployee('e-1', { status: 'inactive' }).subscribe();
    const update = http.expectOne(`${baseUrl}/e-1`);
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body).toEqual({ status: 'inactive' });
    update.flush({ success: true, message: 'ok', data: { _id: 'e-1', ...createBody, status: 'inactive', createdAt: '', updatedAt: '' } } satisfies EmployeeDetailsResponse);
  });

  it('deletes an employee and propagates HTTP errors', () => {
    service.deleteEmployee('e-1').subscribe();
    const request = http.expectOne(`${baseUrl}/e-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush({ success: true, message: 'deleted' });

    let received: HttpErrorResponse | undefined;
    service.getEmployeeById('missing').subscribe({ error: (error: HttpErrorResponse) => received = error });
    http.expectOne(`${baseUrl}/missing`).flush({ message: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(received?.status).toBe(404);
  });
});
