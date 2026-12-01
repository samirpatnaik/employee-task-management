import { Component, input, output } from '@angular/core';
import { Employee } from '../../models/employee.model';

export type EmployeeSortField = 'name' | 'email' | 'department' | 'designation' | 'status' | 'createdAt';

@Component({
  imports: [],
  selector: 'app-employee-table',
  styleUrl: './employee-table.scss',
  templateUrl: './employee-table.html',
})
export class EmployeeTable {
  employees = input<Employee[]>([]);
  viewEmployee = output<string>();
  editEmployee = output<string>();
  deleteEmployee = output<Employee>();
  deletingEmployeeId = input<string | null>(null);
  sortBy = input<EmployeeSortField>('createdAt');
  sortOrder = input<'asc' | 'desc'>('desc');
  sortChange = output<EmployeeSortField>();

  sortLabel(field: EmployeeSortField): string {
    if (this.sortBy() !== field) return `Sort by ${field}`;
    return `Sorted ${this.sortOrder() === 'asc' ? 'ascending' : 'descending'}`;
  }
}
