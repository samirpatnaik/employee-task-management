import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/pages/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'employees',
    loadComponent: () =>
      import('./features/employees/pages/employee-list/employee-list').then((m) => m.EmployeeList),
  },
  {
    path: 'employees/new',
    loadComponent: () =>
      import('./features/employees/pages/employee-form/employee-form').then((m) => m.EmployeeForm),
  },
  {
    path: 'employees/:id',
    loadComponent: () =>
      import('./features/employees/pages/employee-details/employee-details').then(
        (m) => m.EmployeeDetails,
      ),
  },
  {
    path: 'employees/:id/edit',
    loadComponent: () =>
      import('./features/employees/pages/employee-form/employee-form').then((m) => m.EmployeeForm),
  },
  {
    path: 'tasks',
    loadComponent: () =>
      import('./features/tasks/pages/task-list/task-list').then((m) => m.TaskList),
  },
  {
    path: 'tasks/new',
    loadComponent: () =>
      import('./features/tasks/pages/task-form/task-form').then((m) => m.TaskForm),
  },
  {
    path: 'tasks/:id',
    loadComponent: () =>
      import('./features/tasks/pages/task-details/task-details').then((m) => m.TaskDetails),
  },
  {
    path: 'tasks/:id/edit',
    loadComponent: () =>
      import('./features/tasks/pages/task-form/task-form').then((m) => m.TaskForm),
  },
  { path: '**', redirectTo: 'dashboard' },
];
