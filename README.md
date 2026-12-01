# Employee & Task Management System

A full-stack application for managing employee records and tracking tasks, built with the **MEAN stack**: MongoDB, Express.js, Angular, and Node.js.

**Project status:** Employee and Task workflows are implemented with a redesigned, responsive Angular interface. Integration testing and further hardening are ongoing.

## Overview

The Employee & Task Management System brings employee management and task tracking into one application. It uses a modular Angular frontend and a TypeScript-based Express backend, with MongoDB for persistence.

The project emphasizes maintainable architecture, type safety, REST API design, request validation, accessible UI states, and incremental testing.

## Technology Stack

### Frontend
- Angular 22
- TypeScript
- SCSS
- Angular Router with lazy-loaded feature routes
- Angular Signals for component state
- RxJS for asynchronous workflows and reactive data handling
- Reactive Forms
- Angular `HttpClient` for REST API integration

### Backend
- Node.js
- Express.js
- TypeScript
- MongoDB
- Mongoose
- Zod request validation
- RESTful API architecture
- Centralized error-handling middleware

### Development Tools
- Git and GitHub
- Visual Studio Code
- npm
- Prettier
- Postman for API testing

## Features

### Dashboard

- Workforce KPIs for total employees, tasks, completed tasks, pending tasks, and overdue tasks.
- Task status and priority distributions, including zero-count categories.
- Five most recently updated tasks with their assigned employee and department where available.
- Refresh, loading, retry, error, and empty states.
- Dashboard statistics are retrieved from a backend aggregation endpoint rather than loading full Employee and Task collections.

### Employee Management

- Create, view, update, and delete employee records.
- Employee list with server-backed search, filtering, and pagination.
- Sortable employee directory with department filters and view, edit, and delete actions.
- Employee details page with profile information and paginated assigned tasks.
- Reusable employee table component.
- Reactive employee forms with validation and field-level feedback.
- Loading, error, empty, and retry states.
- Shared, accessible delete confirmation modal with loading and retryable error states.
- Pagination handling when a deletion leaves the current page empty.

### Task Management

- Create, view, update, and delete tasks.
- Assign tasks to employees through the employee relationship.
- View task details, including assigned employee profile information and task metadata.
- Set task status:
  - `todo`
  - `in-progress`
  - `completed`
- Set task priority:
  - `low`
  - `medium`
  - `high`
- Optional task due date.
- Shared task form for create and edit workflows.
- Task list search across title and description.
- Filter tasks by status, priority, and assigned employee.
- Sort tasks by supported fields in ascending or descending order.
- Server-side pagination.
- Task details and create/edit forms with priority controls and edit-mode status updates.
- Optional due dates are edited as calendar dates and sent to the API as UTC ISO datetimes.
- Loading, error, empty, retry, and deletion feedback states.
- Shared delete confirmation modal for Employee and Task deletion.

### Application Shell and Design System

- Responsive navigation shell with a dark navy sidebar and mobile drawer.
- Shared visual language across the Dashboard, Employee, and Task pages.
- Responsive layouts for directory tables and detail/form pages.

### API Validation and Error Handling

- Validate request bodies and list query parameters.
- Validate task list query parameters, including page, limit, search, status, priority, sort field, and sort order.
- Return structured validation errors with field names and messages.
- Handle common API errors, including invalid IDs, missing records, model validation failures, duplicate values, and unexpected server errors.
- Use a consistent response envelope for successful API responses:

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

Error responses use `success: false` and provide a message; validation responses can also include an `errors` array.

## Task List Query Options

The task list API supports server-side query parameters:

| Parameter | Purpose | Supported values / default |
|---|---|---|
| `page` | Page number | Integer, minimum `1`, default `1` |
| `limit` | Records per page | Integer from `1` to `100`, default `10` |
| `search` | Search task title and description | Optional, case-insensitive |
| `status` | Filter by task status | `todo`, `in-progress`, `completed` |
| `priority` | Filter by task priority | `low`, `medium`, `high` |
| `employeeId` | Filter by assigned employee | A valid Employee ID |
| `sortBy` | Field used for sorting | `createdAt`, `updatedAt`, `title`, `status`, `priority`, `dueDate`; default `createdAt` |
| `sortOrder` | Sort direction | `asc` or `desc`; default `desc` |

Search, filters, sorting, and pagination are handled by the backend rather than by loading the complete task collection into the browser.

## API Overview

The backend exposes REST endpoints for Employee, Task, and Dashboard resources. The route files are the source of truth for the exact paths and any additional endpoint-specific behavior.

Typical resource operations include:

| Resource | HTTP method | Operation |
|---|---|---|
| Employees | `GET` | Retrieve employee records |
| Employees | `GET` | Retrieve one employee |
| Employees | `POST` | Create an employee |
| Employees | `PATCH` | Update an employee |
| Employees | `DELETE` | Delete an employee |
| Tasks | `GET` | Retrieve tasks, with query options |
| Tasks | `GET` | Retrieve one task |
| Tasks | `POST` | Create a task |
| Tasks | `PATCH` | Update a task |
| Tasks | `DELETE` | Delete a task |
| Dashboard | `GET` | Retrieve workforce and task summary statistics |

Check `backend/src/routes/` for the configured base paths and route definitions.
The dashboard summary endpoint is `GET /api/dashboard/summary`.

## Project Structure

```text
employee-task-management/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── dtos/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   └── server.ts
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   └── app/
│   │       ├── features/
│   │       │   ├── dashboard/
│   │       │   │   ├── models/
│   │       │   │   ├── pages/dashboard/
│   │       │   │   └── services/
│   │       │   ├── employees/
│   │       │   │   ├── components/
│   │       │   │   ├── models/
│   │       │   │   ├── pages/
│   │       │   │   └── services/
│   │       │   └── tasks/
│   │       │       ├── models/
│   │       │       ├── pages/
│   │       │       └── services/
│   │       ├── shared/
│   │       │   └── components/confirmation-dialog/
│   │       └── app.routes.ts
│   ├── angular.json
│   └── package.json
│
└── README.md
```

The feature folders separate Dashboard, Employee, and Task functionality. Page components are lazy-loaded through the Angular router; shared UI such as the confirmation dialog lives under `app/shared`. Within the backend, controllers handle HTTP requests, services contain application logic, models define MongoDB documents, and validators/middleware handle incoming request validation and errors.

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB running locally or an accessible MongoDB service
- Git
- Angular CLI compatible with the Angular version used by the project

### 1. Clone the repository

```bash
git clone https://github.com/samirpatnaik/employee-task-management.git
cd employee-task-management
```

### 2. Configure and install the backend

```bash
cd backend
npm install
```

Create a `.env` file in the backend directory using `.env.example` as a reference. Configure `MONGODB_URI` and `PORT`; the example uses port `3000` for the API.

Start the backend in a terminal from `backend/`:

```bash
npm run dev
```

### 3. Install and start the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Start the Angular development server from `frontend/`:

```bash
npm start
```

### 4. Open the application

Open `http://localhost:4200/`. The current frontend Employee, Task, and Dashboard services call the API at `http://localhost:3000`; keep the backend `PORT` aligned with that address for local development.

### Frontend verification

From `frontend/`, run the existing unit tests and production build:

```bash
npm test -- --watch=false
npm run build
```

From `backend/`, compile the backend TypeScript:

```bash
npm run build
```

## Validation and Testing

The frontend has unit tests for key components and service behavior. Current package scripts provide frontend tests and builds, and a backend TypeScript build. The project does not currently define a backend test or lint script.

The implemented workflows include:

- Employee and Task create, read, update, and delete operations.
- Task assignment to an employee.
- Task search, status/priority filtering, sorting, and pagination.
- API validation for invalid query parameters, request payloads, and IDs.
- Handling missing records and backend failures.
- Dashboard refresh, analytics, loading/error/empty states, and deletion feedback.
- Frontend loading/error states and retry behavior across Employee and Task pages.
- Pagination behavior after deleting the final record on a page.

Selected Angular components include unit-test files. Run the test scripts defined in the relevant `package.json` files to execute the current automated test suites.

## Development Practices

The project aims to follow these practices:

- Separation of concerns across routes, controllers, services, models, and validators.
- Type-safe application development with TypeScript.
- Schema-based validation of incoming API requests.
- Consistent API response structures and centralized error handling.
- Reusable Angular components and services.
- Angular Signals for local state and RxJS for asynchronous streams.
- Subscription cleanup using Angular lifecycle-aware RxJS utilities.
- Accessible status, alert, and form-validation feedback.
- Server-side filtering, sorting, and pagination for task lists.
- Incremental implementation, manual API checks, and regression testing.

## Current Development Focus

The main Employee and Task workflows and redesigned frontend pages have been implemented. The next development focus is:

- End-to-end integration and regression testing across Employee and Task workflows.
- Reviewing edge cases and relationship consistency.
- Further backend security and performance review.
- Expanding automated unit and integration test coverage.
- Reviewing deployment configuration and documentation.

## Security Notes

- Never commit real `.env` files, passwords, API keys, access tokens, or database credentials.
- Use `.env.example` only for placeholder configuration.
- Keep generated build output and dependency directories out of version control.
- Use synthetic data for development and demonstrations.
- Review authorization, authentication, input validation, and production configuration before deploying the application.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

## Author

**Samir Kumar Patnaik**

- GitHub: [samirpatnaik](https://github.com/samirpatnaik)
- Portfolio: [samirpatnaik.github.io](https://samirpatnaik.github.io/)
- LinkedIn: [Samir Kumar Patnaik](https://www.linkedin.com/in/samir-kumar-patnaik/)

---

*This project is under active development. Features, setup instructions, and architecture may evolve as implementation and testing continue.*
