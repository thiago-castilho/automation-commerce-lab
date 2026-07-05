# Automation Commerce Lab

Automation Commerce Lab is a realistic e-commerce application built to be used as a target system in automation framework POCs.

It gives you a web UI, a REST API, authentication, role-based access control, database state, deterministic seeds and business flows that external automation tools can exercise.

This project is intentionally framework-agnostic. It does not install, configure or recommend Playwright, Cypress, Robot Framework, TestCafe, WebdriverIO, Detox or any other automation framework. Your automation experiments should live outside this repository.

## Read This First

All commands in this README must be executed from the project root unless a section explicitly says otherwise.

The project root is this folder:

```text
automation-commerce-lab/
```

Open a terminal and go to the folder where you downloaded or cloned this project.

Example for Git Bash, macOS or Linux:

```bash
cd path/to/automation-commerce-lab
```

Example for PowerShell on Windows:

```powershell
cd C:\path\to\automation-commerce-lab
```

To confirm you are in the right folder, run:

```bash
pwd
```

PowerShell equivalent:

```powershell
Get-Location
```

The displayed path should end in:

```text
automation-commerce-lab
```

You should also see files such as `package.json`, `docker-compose.yml`, `.env.example`, `README.md`, `apps` and `packages` when you run:

```bash
ls
```

## What Is Included

- Responsive e-commerce UI built with Next.js.
- REST API built with NestJS, with input validation and proper HTTP status codes.
- PostgreSQL persistence through Prisma.
- Local login/logout with seeded customer, operator and admin users.
- Catalog with search, filters, pagination and product detail pages.
- Customer flows for cart (add, change quantity, remove), coupon, checkout and order history.
- Backoffice flows: product filter table, stock editing, hide/show products, product creation modal, real image upload, order status changes and user role management.
- Friendly UI states for anonymous access, denied access, loading, empty, not-found and API-offline situations.
- Development-only endpoints to reset and seed deterministic scenarios, with fixed IDs so sessions survive resets.
- Docker Compose setup for local execution.
- API unit tests, API integration tests (against the local database) and UI component tests.

## What Is Not Included

- No automation framework suites.
- No benchmark harness.
- No framework-specific selectors, adapters or wrappers.
- No native mobile app.
- No production-ready identity provider.
- No real payment gateway.

## Project Structure

```text
automation-commerce-lab/
  apps/
    api/                 NestJS API, Prisma schema, seed and API tests
    web/                 Next.js UI, components and UI tests
  packages/
    shared/              Shared roles, statuses, scenarios and basic types
  docker-compose.yml     Local Postgres + API + Web
  .env.example           Local environment template
  package.json           Root scripts. Run commands from here.
```

## Prerequisites

Install these before running the project.

### Node.js

Required version: Node.js 22 or newer.

Check your version:

```bash
node --version
```

Expected result:

```text
v22.x.x
```

Node 22 is required because the API scripts use Node's native `--env-file-if-exists` flag to load the root `.env` file.

### npm

Check your version:

```bash
npm --version
```

On PowerShell, if `npm` is blocked by execution policy, use `npm.cmd` instead:

```powershell
npm.cmd --version
```

Throughout this README:

- In Git Bash, use `npm`.
- In PowerShell, use `npm.cmd` if `npm` fails.

### Docker Desktop

Docker is required for the recommended beginner setup because it runs PostgreSQL for you.

Check Docker:

```bash
docker --version
docker compose version
```

Docker Desktop must also be open/running before you start PostgreSQL.

### Ports

These ports must be free:

| Port | Used by |
| --- | --- |
| `3000` | Web UI |
| `4000` | API |
| `5432` | PostgreSQL |

If something else is using one of these ports, stop that process before continuing.

## Environment File

The project needs a `.env` file in the project root.

From the project root, create it:

```bash
cp .env.example .env
```

PowerShell equivalent:

```powershell
Copy-Item .env.example .env
```

Confirm it exists:

```bash
ls .env
```

The file must be here:

```text
automation-commerce-lab/.env
```

Do not put the only copy here:

```text
automation-commerce-lab/apps/api/.env
```

The Prisma schema is inside `apps/api`, but the project scripts are designed to load `.env` from the project root.

Default local values:

```env
NODE_ENV=development
DATABASE_URL=postgresql://acl:acl_password@localhost:5432/automation_commerce_lab?schema=public
JWT_SECRET=local-dev-secret-change-me
API_PORT=4000
WEB_PORT=3000
NEXT_PUBLIC_API_URL=http://localhost:4000
```

For local POC usage, the default `JWT_SECRET` works. For anything shared with other people, replace it with a long random value.

## Recommended Setup For Beginners

This is the easiest development setup:

- PostgreSQL runs in Docker.
- API and Web run through npm on your machine.

Run every command below from the project root.

### 1. Install Dependencies

Git Bash:

```bash
npm install
```

PowerShell:

```powershell
npm.cmd install
```

This creates `node_modules`. It can take a few minutes.

### 2. Start PostgreSQL

Make sure Docker Desktop is running first.

Git Bash:

```bash
npm run docker:postgres
```

PowerShell:

```powershell
npm.cmd run docker:postgres
```

This starts only the database container.

To confirm the container is running:

```bash
docker ps
```

You should see a container named:

```text
acl-postgres
```

### 3. Run Database Migration

The migration creates the database tables.

Git Bash:

```bash
npm run db:migrate
```

PowerShell:

```powershell
npm.cmd run db:migrate
```

If you see `P1001: Can't reach database server`, PostgreSQL is not running or port `5432` is not reachable.

### 4. Seed The Database

The seed creates users, products, a cart and an example order.

Git Bash:

```bash
npm run db:seed
```

PowerShell:

```powershell
npm.cmd run db:seed
```

Expected result includes:

```text
Seed completed with deterministic users, products, cart and order.
```

### 5. Start The App

Git Bash:

```bash
npm run dev
```

PowerShell:

```powershell
npm.cmd run dev
```

This starts both:

- API at `http://localhost:4000`
- Web UI at `http://localhost:3000`

Keep this terminal open while using the app.

### 6. Open The App

Open this URL in your browser:

```text
http://localhost:3000
```

Open Swagger/OpenAPI here:

```text
http://localhost:4000/docs
```

## Alternative: Run Everything With Docker

Use this if you want Docker to run PostgreSQL, API and Web.

Run from the project root:

```bash
docker compose up --build
```

PowerShell uses the same command:

```powershell
docker compose up --build
```

Docker starts:

- PostgreSQL at `localhost:5432`
- API at `http://localhost:4000`
- Web UI at `http://localhost:3000`
- Swagger/OpenAPI at `http://localhost:4000/docs`

To stop containers and remove the database volume:

```bash
docker compose down -v
```

Warning: `docker compose down -v` deletes the local Postgres data volume. This is useful for a clean reset, but it removes local database state.

## Seeded Users

These credentials are for local POC usage only.

| Role | Email | Password | Typical Area |
| --- | --- | --- | --- |
| customer | `customer@acl.local` | `Customer123!` | Catalog, cart, checkout, orders |
| operator | `operator@acl.local` | `Operator123!` | Products and orders through the API |
| admin | `admin@acl.local` | `Admin123!` | Backoffice UI: products, orders and users |

The `/admin` backoffice page in the web UI is visible only to admin users. Operators can still use the operator-level API endpoints (product updates and order status changes).

Use the login panel on the left side of the UI.

## Main UI URLs

Open these in your browser after `npm run dev` or `docker compose up --build` is running.

| URL | Purpose |
| --- | --- |
| `http://localhost:3000/` | Catalog, search, filters and pagination |
| `http://localhost:3000/products/ergo-keyboard-pro` | Product detail |
| `http://localhost:3000/cart` | Authenticated cart |
| `http://localhost:3000/checkout` | Checkout with approved and declined payment options |
| `http://localhost:3000/orders` | Authenticated order history or backoffice order list |
| `http://localhost:3000/admin` | Backoffice dashboard (admin users only) |

## Main API Endpoints

The API base URL is:

```text
http://localhost:4000/api
```

Swagger/OpenAPI is available at:

```text
http://localhost:4000/docs
```

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Login and issue JWT/cookie session (accepts optional `ttlSeconds` outside production to automate expired-session flows) |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `GET` | `/api/auth/me` | Current authenticated user |
| `GET` | `/api/products` | Catalog with `q`, `category` and `page` query params |
| `GET` | `/api/products/:idOrSlug` | Product detail |
| `GET` | `/api/cart` | Current customer cart |
| `POST` | `/api/cart/items` | Add product to cart |
| `PUT` | `/api/cart/items/:productId` | Change cart quantity |
| `POST` | `/api/cart/coupon` | Apply coupon such as `POC10` |
| `POST` | `/api/orders/checkout` | Create order from current cart |
| `GET` | `/api/orders` | List customer or backoffice orders |
| `PUT` | `/api/orders/:id/status` | Operator/admin order status change |
| `GET` | `/api/admin/products` | Backoffice product list |
| `POST` | `/api/admin/products` | Admin product creation |
| `PUT` | `/api/admin/products/:id` | Operator/admin product update |
| `POST` | `/api/admin/products/:id/image` | Admin image upload (`multipart/form-data`, field `file`, images up to 2MB) |
| `GET` | `/api/admin/users` | Admin user list |
| `PUT` | `/api/admin/users/:id/role` | Admin role change (cannot change your own role) |

## Deterministic Development Scenarios

Use these endpoints to reset state before a POC run.

They only work when `NODE_ENV` is not `production`.

Seeded entities use fixed IDs (`user-customer`, `user-operator`, `user-admin`, `prod-<slug>`, `cart-customer`, `order-seed-shipped`). Because IDs are stable, active sessions remain valid after a reset and automation scripts can rely on the same identifiers across runs.

| Method | Endpoint | Result |
| --- | --- | --- |
| `POST` | `/api/dev/reset` | Recreates users, products, cart and a shipped order |
| `POST` | `/api/dev/seed/low-stock` | Resets the database and leaves a product with low stock |
| `POST` | `/api/dev/seed/payment-declined` | Resets the database and creates a declined order |
| `POST` | `/api/dev/seed/cancelled-order` | Resets the database and marks the latest order as cancelled |
| `POST` | `/api/dev/seed/empty-cart` | Resets the database and clears all cart items |

PowerShell example:

```powershell
Invoke-RestMethod -Method Post http://localhost:4000/api/dev/reset
```

Git Bash example:

```bash
curl -X POST http://localhost:4000/api/dev/reset
```

## Useful Commands

Run these from the project root.

| Command | What it does |
| --- | --- |
| `npm run docker:postgres` | Starts only PostgreSQL in Docker |
| `npm run dev` | Starts API and Web locally through npm |
| `npm run build` | Builds shared package, API and Web |
| `npm run lint` | Runs project lint/type validation |
| `npm run typecheck` | Runs TypeScript validation |
| `npm run test` | Runs API and UI tests. The API integration tests need PostgreSQL running and migrated (`npm run docker:postgres` + `npm run db:migrate`) and they reset the database |
| `npm run db:migrate` | Applies development database migrations |
| `npm run db:seed` | Recreates deterministic seed data |
| `npm run docker:up` | Builds and starts all Docker services |
| `npm run docker:down` | Stops Docker services and removes the DB volume |

PowerShell may require `npm.cmd`:

```powershell
npm.cmd run dev
```

## Using This App In Automation Studies

- Keep framework test suites outside this repository.
- Start each comparison from the same deterministic scenario using `/api/dev/reset` or `/api/dev/seed/:scenario`.
- Use the same user profile, browser size and dataset across tools.
- Prefer user-visible labels, roles and text for black-box testing.
- Use the stable URLs, fixed IDs and seeded data when you need deterministic setup.
- To automate expired-session flows, log in with a short custom TTL: `POST /api/auth/login` with `{"email":"...","password":"...","ttlSeconds":10}` (development only).
- Record framework-specific observations outside this app: setup complexity, selector strategy, waiting model, reporting, debugging, flakiness and maintenance cost.

## Verification Checklist

After setup, verify the app manually:

1. Open `http://localhost:3000`.
2. Log in as `customer@acl.local` with password `Customer123!`.
3. Search and filter products.
4. Add a product to the cart.
5. Open `http://localhost:3000/cart`.
6. Apply coupon `POC10`.
7. Open `http://localhost:3000/checkout`.
8. Complete checkout with `Approved card`.
9. Repeat checkout with `Declined card` and confirm a declined payment state.
10. Log in as `admin@acl.local` with password `Admin123!`.
11. Open `http://localhost:3000/admin`.
12. Filter the product table, edit a stock value, hide/show a product and upload a product image.
13. Create a product through the "New product" modal.
14. Change an order status and a user role.
15. Call `/api/dev/reset`.
16. Confirm the state returns to the documented baseline.

## Troubleshooting

### `npm` is blocked in PowerShell

Use `npm.cmd` instead:

```powershell
npm.cmd install
```

### `Environment variable not found: DATABASE_URL`

This means Prisma did not receive the database connection string.

From the project root, check:

```bash
pwd
ls .env
cat .env
```

PowerShell equivalent:

```powershell
Get-Location
Test-Path .env
Get-Content .env
```

You should be in `automation-commerce-lab`, and `.env` should contain:

```env
DATABASE_URL=postgresql://acl:acl_password@localhost:5432/automation_commerce_lab?schema=public
```

If `.env` does not exist, create it from the project root:

```bash
cp .env.example .env
```

### `P1001: Can't reach database server at localhost:5432`

This means `.env` was loaded, but PostgreSQL is not reachable.

Most common causes:

- Docker Desktop is not running.
- The Postgres container was not started.
- Another process is using port `5432`.
- `DATABASE_URL` points to the wrong host or port.

From the project root, start PostgreSQL:

```bash
npm run docker:postgres
```

Then confirm it is running:

```bash
docker ps
```

You should see `acl-postgres`.

Then retry:

```bash
npm run db:migrate
npm run db:seed
```

### Port already in use

The project needs ports `3000`, `4000` and `5432`.

If one is already in use, stop the other application first. Beginners should avoid changing ports until the default setup works once.

### Authenticated pages fail

Log in through the panel on the left side of the UI.

The app stores an HTTP-only cookie named `acl_session`. Authenticated pages such as `/cart`, `/orders` and `/admin` need that cookie.

Also check you are using the right role:

- `customer` can use cart, checkout and personal orders.
- `operator` can use the operator API endpoints, but not the `/admin` UI page.
- `admin` can use the `/admin` backoffice UI with products, orders and users.

### Development endpoints fail in production

This is expected.

`/api/dev/reset` and `/api/dev/seed/:scenario` only work when `NODE_ENV` is not `production`.

### `npm run build` fails with `EPERM ... query_engine-windows.dll.node`

On Windows, `prisma generate` cannot replace the query engine DLL while the API is running, because the running process keeps the file locked.

Stop `npm run dev` (and any other API process), then run the build again.

### API dev process dies right after starting on Windows

If the project lives inside a OneDrive-synced folder, file watchers can be triggered by OneDrive and process restarts may fail with `Acesso negado` (access denied).

The `dev` script already uses Node's built-in watcher (`node --watch`), which is resilient to this. If the problem persists:

- Pause OneDrive sync while developing, or move the project outside OneDrive.
- As a fallback, run the API without watch: `npm run build -w @acl/api && npm run start -w @acl/api`.

### Full Docker setup does not reflect local code changes

`docker compose up --build` builds images from the current files.

If you edit code and run in full Docker mode, rebuild:

```bash
docker compose up --build
```

For active development, the beginner setup with `npm run dev` is easier because it watches local code changes.

## Contributing

Contributions are welcome. This project aims to stay a small, deterministic and beginner-friendly automation target, so keep changes focused and avoid adding features that make the app harder to reason about.

### How to contribute

1. Fork the repository and create a branch from `main`:

```bash
git checkout -b feat/short-description
```

2. Follow the setup in [Recommended Setup For Beginners](#recommended-setup-for-beginners) to get the app running locally.
3. Make your changes. Keep the deterministic seeds, fixed IDs and stable selectors intact, since external automation suites depend on them.
4. Validate your changes before opening a pull request:

```bash
npm run lint
npm run typecheck
npm run test
```

The API integration tests need PostgreSQL running and migrated (`npm run docker:postgres` + `npm run db:migrate`) and they reset the database.

5. Update the README if your change affects setup, endpoints, seeded data or URLs.
6. Open a pull request with a clear description of what changed and why.

### Guidelines

- Do not commit framework test suites to this repository. Keep them in separate repositories, as described in [Using This App In Automation Studies](#using-this-app-in-automation-studies).
- Do not change seeded credentials, fixed IDs or default ports unless there is a strong reason, since they are part of the documented contract.
- Prefer small, reviewable pull requests over large ones.
- For bugs, open an issue with reproduction steps, expected behavior and actual behavior.
