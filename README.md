# Digital Khata Backend (MVP)

Node.js + Express + TypeScript + PostgreSQL + Prisma backend for the Digital Khata app.

## Stack
- Node.js, Express.js, TypeScript
- PostgreSQL + Prisma ORM
- JWT auth + bcrypt
- Zod validation
- REST API

## Project Structure
```
backend/
  prisma/
    schema.prisma
    seed.ts
    migrations/0001_init/migration.sql
  src/
    config/        # env, prisma client
    middleware/    # auth, validation, error handler
    routes/        # express routes
    controllers/   # thin request handlers
    services/      # business logic
    validators/    # zod schemas
    utils/         # helpers (money, errors, response)
    app.ts
    server.ts
  .env.example
  package.json
  tsconfig.json
```

## Setup

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Configure environment
Create `.env` from the example:
```powershell
Copy-Item .env.example .env
```
Update `DATABASE_URL` and `JWT_SECRET`.

### 3. Create DB and run migrations
Make sure PostgreSQL is running and the database exists.

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
```
If you prefer to apply the included SQL migration manually, use `prisma/migrations/0001_init/migration.sql`.

### 4. Seed demo data
```bash
npm run prisma:seed
```

Demo login:
- Email: `owner@demo.com`
- Password: `demo1234`

### 5. Run the server
```bash
npm run dev
```
API base: `http://localhost:4000/api`
Health: `GET /api/health`

## Scripts
- `npm run dev` - start dev server (tsx watch)
- `npm run build` - compile TypeScript
- `npm run start` - run compiled server
- `npm run lint` - TypeScript typecheck (`tsc --noEmit`)
- `npm run prisma:generate` - generate Prisma client
- `npm run prisma:migrate` - run dev migration
- `npm run prisma:seed` - seed demo data

## Auth
- JWT Bearer token in `Authorization: Bearer <token>`
- Protected routes require a valid token.
- Shop-scoped routes require the user to have created a shop profile.

## API Endpoints (MVP)

### Health
- `GET /api/health` - health check

### Auth
- `POST /api/auth/register` - register `{ name, email, phone?, password }`
- `POST /api/auth/login` - login `{ email, password }`
- `POST /api/auth/logout` - logout (auth)
- `GET /api/auth/me` - current user profile (auth)

### Shop
- `POST /api/shop` - create shop (auth)
- `GET /api/shop/me` - get my shop (auth)
- `PUT /api/shop/me` - update my shop (auth)

### Customers (auth + shop)
- `POST /api/customers` - add customer
- `GET /api/customers?search=` - list customers (includes balances)
- `GET /api/customers/:id` - customer detail + recent ledger/sales + balance
- `PUT /api/customers/:id` - update customer
- `DELETE /api/customers/:id` - delete customer

### Ledger / Udhaar (auth + shop)
- `POST /api/ledger` - add transaction `{ customerId, type: "CREDIT"|"PAYMENT", amount, note?, reference? }`
- `GET /api/ledger?limit=50` - recent shop transactions
- `GET /api/ledger/customer/:customerId` - customer ledger + summary

### Sales (auth + shop)
- `POST /api/sales` - create sale `{ customerId?, items:[{productId?, name, quantity, unitPrice}], discount?, paidAmount?, note? }`
- `GET /api/sales` - list sales
- `GET /api/sales/summary` - daily/weekly/monthly totals
- `GET /api/sales/:id` - sale detail

### Expenses (auth + shop)
- `POST /api/expenses` - add expense
- `GET /api/expenses?category=` - list expenses
- `GET /api/expenses/summary` - daily/monthly summary + by category
- `GET /api/expenses/:id` - expense detail
- `PUT /api/expenses/:id` - update expense
- `DELETE /api/expenses/:id` - delete expense

### Dashboard (auth + shop)
- `GET /api/dashboard/overview` - today's sales/expenses, totals, outstanding credit, recent transactions, weekly/monthly series

### Products / Inventory (auth + shop)
- `POST /api/products` - add product
- `GET /api/products?search=&lowStock=true` - list products (low stock filter)
- `GET /api/products/:id` - product detail
- `PUT /api/products/:id` - update product
- `DELETE /api/products/:id` - delete product

### Reports (auth + shop)
- `GET /api/reports/daily?date=YYYY-MM-DD`
- `GET /api/reports/weekly?date=YYYY-MM-DD`
- `GET /api/reports/monthly?month=YYYY-MM`
- `GET /api/reports/outstanding`

### AI (auth + shop)
- `GET /api/ai/status` - provider/config status
- `POST /api/ai/insights` - data-grounded business insights (shop aggregates only; no PII sent)

## Response Format
Success:
```json
{ "success": true, "message": "...", "data": { } }
```
Error:
```json
{ "success": false, "message": "...", "errors": [] }
```

## Notes / Business Rules
- Passwords are hashed with bcrypt; JWT used for auth.
- Every record is scoped by `shopId`; services query by authenticated user's shop.
- Outstanding balance = total CREDIT - total PAYMENT (from real DB transactions).
- Customer-linked sale creation writes ledger CREDIT (net) and PAYMENT (paid) inside a DB transaction.
- Product stock is decremented atomically during sale creation.
- Money uses Prisma Decimal + rounding helpers (no float math for totals).

## Known / Remaining
- No automated test suite yet (manual smoke tests recommended).
- No refresh-token/session blacklist (stateless JWT logout).
- AI endpoint returns deterministic aggregate insights unless an external provider is wired via env.
- Add pagination/filtering for large lists if needed.
- Swagger/OpenAPI not generated (endpoint list documented here).
