import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { TaskService } from './task.service';
import { environment } from '../../../../environments/environment';
import { TaskDetailResponse, TaskListResponse } from '../models/task.model';

describe('TaskService', () => {
  let service: TaskService;
  let http: HttpTestingController;
  const baseUrl = `${environment.apiBaseUrl}/tasks`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TaskService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('constructs list query parameters for search, filters, sorting, and pagination', () => {
    let received: TaskListResponse | undefined;
    service.getAllTasks(2, 15, 'release', 'todo', 'high', 'title', 'asc', 'employee-1').subscribe((response) => received = response);
    const request = http.expectOne((req) => req.url === baseUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys().sort()).toEqual(['employeeId', 'limit', 'page', 'priority', 'search', 'sortBy', 'sortOrder', 'status']);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('15');
    expect(request.request.params.get('search')).toBe('release');
    expect(request.request.params.get('status')).toBe('todo');
    expect(request.request.params.get('priority')).toBe('high');
    expect(request.request.params.get('employeeId')).toBe('employee-1');
    expect(request.request.params.get('sortBy')).toBe('title');
    expect(request.request.params.get('sortOrder')).toBe('asc');
    const response = { success: true, data: { tasks: [], pagination: { page: 2, limit: 15, total: 0, totalPages: 0 } }, message: 'ok' } satisfies TaskListResponse;
    request.flush(response);
    expect(received).toEqual(response);
  });

  it('uses the detail endpoint and sends create/update payloads', () => {
    service.getTaskById('t-1').subscribe();
    const detail = http.expectOne(`${baseUrl}/t-1`);
    expect(detail.request.method).toBe('GET');
    detail.flush({ success: true, message: 'ok', data: { _id: 't-1' } } as TaskDetailResponse);

    const createBody = { title: 'Plan', description: 'Prepare release', employeeId: 'e-1', priority: 'high' as const };
    service.createTask(createBody).subscribe();
    const create = http.expectOne(baseUrl);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(createBody);
    create.flush({ success: true, message: 'ok', data: { _id: 't-1' } } as TaskDetailResponse);

    service.updateTask('t-1', { status: 'completed', dueDate: null }).subscribe();
    const update = http.expectOne(`${baseUrl}/t-1`);
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body).toEqual({ status: 'completed', dueDate: null });
    update.flush({ success: true, message: 'ok', data: { _id: 't-1' } } as TaskDetailResponse);
  });

  it('deletes by ID and propagates HTTP errors', () => {
    service.deleteTask('t-1').subscribe();
    const deletion = http.expectOne(`${baseUrl}/t-1`);
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush({ success: true, message: 'deleted' });

    let received: HttpErrorResponse | undefined;
    service.getTaskById('missing').subscribe({ error: (error: HttpErrorResponse) => received = error });
    http.expectOne(`${baseUrl}/missing`).flush({ message: 'not found' }, { status: 404, statusText: 'Not Found' });
    expect(received?.status).toBe(404);
  });
});
