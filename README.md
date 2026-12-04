# Restaurant-OS

Restaurant-OS is a portal for restaurant teams and customers. Chapter 1 establishes the account, routing, and data foundations for future inventory, sales, and insights workflows.

## What you can use

- Sign up and log in as a customer, or log in with the seeded admin account.
- Open the role-protected admin dashboard and its section placeholders.
- Open a public table link to browse the restaurant’s menu, search by item name, and filter for vegetarian dishes.
- Migrate and seed a PostgreSQL database with a demo restaurant, six tables, four categories, 15 menu items, inventory items, and recipes.

## Stack

Next.js App Router with strict TypeScript and ESLint, Tailwind CSS with shadcn/ui, PostgreSQL with Prisma ORM, Auth.js v5 with Credentials and JWT sessions, bcryptjs, and Zod. Zustand is installed for later use.

## Setup

Use Node.js 22.12 or newer on a supported LTS line, npm, and a running PostgreSQL instance. Create an empty database named `restaurant_os` using a role that can connect and create tables.

1. Install dependencies and create your local environment file.

   ```powershell
   npm.cmd ci
   Copy-Item .env.example .env
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

2. Open `.env` and set `DATABASE_URL` to your PostgreSQL connection URL and `AUTH_SECRET` to the generated value. Keep `NEXTAUTH_URL` set to `http://localhost:3000` for local development.
3. Apply the checked-in migration, seed the database, and verify the build.

   ```powershell
   npx.cmd prisma migrate deploy
   npm.cmd run db:seed
   npm.cmd run lint
   npm.cmd run build
   ```

   Use `npm.cmd run db:migrate -- --name your_change` when creating a new migration after a schema change.

The seed creates the local demo accounts below. Use the demo accounts only in development. You can set `SEED_ADMIN_PASSWORD` and `SEED_CUSTOMER_PASSWORD` before the first seed to use different passwords. Rerunning the seed preserves existing account passwords.

| Role | Email | Development password |
| --- | --- | --- |
| Admin | `admin@restaurant.com` | `Admin@123` |
| Customer | `customer@restaurant.com` | `Customer@123` |

## Run locally

Open [http://localhost:3000](http://localhost:3000) after starting the development server. The seeded public table is at [http://localhost:3000/r/seed-restaurant/table/seed-table-1](http://localhost:3000/r/seed-restaurant/table/seed-table-1).

```powershell
npm.cmd run dev
```
