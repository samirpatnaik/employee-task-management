import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import {
  EmployeeDetailsResponse,
  EmployeeListResponse,
  EmployeeCreateRequest,
  EmployeeUpdateRequest,
  EmployeeDepartmentsResponse,
} from '../models/employee.model';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class EmployeeService {
  private readonly baseUrl = `${environment.apiBaseUrl}/employees`;

  private readonly http = inject(HttpClient);

  getAllEmployees(
    page = 1,
    limit = 10,
    search?: string,
    status?: 'active' | 'inactive',
    department?: string,
    sortBy: 'name' | 'email' | 'department' | 'designation' | 'status' | 'createdAt' = 'createdAt',
    sortOrder: 'asc' | 'desc' = 'desc',
  ) {
    const params: {
      page: number;
      limit: number;
      search?: string;
      status?: 'active' | 'inactive';
      department?: string;
      sortBy: 'name' | 'email' | 'department' | 'designation' | 'status' | 'createdAt';
      sortOrder: 'asc' | 'desc';
    } = {
      page,
      limit,
      sortBy,
      sortOrder,
    };

    if (search) params.search = search;

    if (status) params.status = status;
    if (department) params.department = department;

    return this.http.get<EmployeeListResponse>(this.baseUrl, { params });
  }

  getDepartments() {
    return this.http.get<EmployeeDepartmentsResponse>(`${this.baseUrl}/departments`);
  }

  getEmployeeById(employeeId: string) {
    return this.http.get<EmployeeDetailsResponse>(`${this.baseUrl}/${employeeId}`);
  }

  createEmployee(employeeData: EmployeeCreateRequest) {
    return this.http.post<EmployeeDetailsResponse>(this.baseUrl, employeeData);
  }

  updateEmployee(employeeId: string, employeeData: EmployeeUpdateRequest) {
    return this.http.patch<EmployeeDetailsResponse>(`${this.baseUrl}/${employeeId}`, employeeData);
  }

  deleteEmployee(employeeId: string) {
    return this.http.delete<EmployeeDetailsResponse>(`${this.baseUrl}/${employeeId}`);
  }
}
