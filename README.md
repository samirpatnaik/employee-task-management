# Employee & Task Management System

A full-stack application for managing employee records and tracking tasks, built with the **MEAN stack**: MongoDB, Express.js, Angular, and Node.js.

**Project status:** Core Employee and Task workflows implemented; integration/regression testing and further hardening are ongoing.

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

### Employee Management

- Create, view, update, and delete employee records.
- Employee list with server-backed search, filtering, and pagination.
- Employee details page.
- Reusable employee table component.
- Reactive employee forms with validation and field-level feedback.
- Loading, error, empty, and retry states.
- Delete confirmation and success/error feedback.
- Pagination handling when a deletion leaves the current page empty.

### Task Management

- Create, view, update, and delete tasks.
- Assign tasks to employees through the employee relationship.
- View task details, including the assigned employee.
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
- Filter tasks by status and priority.
- Sort tasks by supported fields in ascending or descending order.
- Server-side pagination.
- Loading, error, empty, retry, and deletion feedback states.

### API Validation and Error Handling

- Validate request bodies, query parameters, and route parameters.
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
| `sortBy` | Field used for sorting | `createdAt`, `updatedAt`, `title`, `status`, `priority`, `dueDate`; default `createdAt` |
| `sortOrder` | Sort direction | `asc` or `desc`; default `desc` |

Search, filters, sorting, and pagination are handled by the backend rather than by loading the complete task collection into the browser.

## API Overview

The backend exposes REST endpoints for the Employee and Task resources. The route files are the source of truth for the exact paths and any additional endpoint-specific behavior.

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

Check `backend/src/routes/` for the configured base paths and route definitions.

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
│   │       │   ├── employees/
│   │       │   │   ├── components/
│   │       │   │   ├── models/
│   │       │   │   ├── pages/
│   │       │   │   └── services/
│   │       │   └── tasks/
│   │       │       ├── models/
│   │       │       ├── pages/
│   │       │       └── services/
│   │       └── app.routes.ts
│   ├── angular.json
│   └── package.json
│
└── README.md
```

The feature folders separate Employee and Task functionality. Within the backend, controllers handle HTTP requests, services contain application logic, models define MongoDB documents, and validators/middleware handle incoming request validation and errors.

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

Create a `.env` file in the backend directory using `.env.example` as a reference. Configure the MongoDB connection string and server port using the variable names expected by the backend configuration.

Start the backend using the development script defined in `backend/package.json`. To see the available scripts:

```bash
npm run
```

### 3. Install and start the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

List the available scripts:

```bash
npm run
```

Start the Angular development server using the script defined in `frontend/package.json`.

### 4. Open the application

Open the local frontend URL printed by the Angular development server. Ensure the backend is running and the frontend API configuration points to the correct backend address.

> Exact script names, ports, and environment variable names are defined by the current project configuration. Refer to the package files and `.env.example` rather than assuming defaults.

## Validation and Testing

The implemented workflows have been exercised during development, including:

- Employee and Task create, read, update, and delete operations.
- Task assignment to an employee.
- Task search, status/priority filtering, sorting, and pagination.
- API validation for invalid query parameters, request payloads, and IDs.
- Handling missing records and backend failures.
- Frontend loading/error states, retry behavior, and deletion feedback.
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

The main Employee and Task workflows and their frontend quality improvements have been implemented. The next development focus is:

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
