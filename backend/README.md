# Backend utilities

## Development seed data

The workforce seed utility inserts 25 fictional employees and 40 fictional tasks. It does not clear collections or update existing business records. It requires an explicit `NODE_ENV=development` or `NODE_ENV=test`, rejects production-like database names, and requires remote database names to identify a development or test database.

Configure `MONGODB_URI` in `backend/.env`. From the `backend` directory, run:

```powershell
$env:NODE_ENV = "development"
npm run seed
```

Use `test` instead of `development` when targeting a test database. The script refuses to run when `NODE_ENV` is unset or has any other value. A deterministic seed marker prevents duplicate runs, and an interrupted run can resume without replacing records. The utility is never run automatically by the application.
