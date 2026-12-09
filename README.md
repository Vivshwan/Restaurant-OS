# Restaurant-OS

Restaurant-OS is a portal for restaurant teams and customers. Chapter 1 establishes the account, routing, and data foundations for future inventory, sales, and insights workflows.

## What you can use

- Sign up and log in as a customer, or log in with the seeded admin account.
- Open the role-protected admin dashboard and its section placeholders.
- Open a public table link to browse the restaurant’s menu, search by item name, and filter for vegetarian dishes.
- Verify a mobile number by SMS at checkout, track your own order, pay, and open the bill receipt.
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

## Phone OTP setup

### Local development

Set `OTP_PROVIDER=mock` to try checkout without sending SMS. Mock is the local default. The development server logs the generated code. Set `OTP_SHOW_DEMO_CODE=true` if you also want the checkout screen to display the code. The flag gives anyone who can reach the demo checkout the ability to verify a number they enter. Keep it off on shared and public deployments.

For the Playwright order smoke test, start a seeded development app with mock mode and demo code display enabled. Set `E2E_OTP_PHONE` to a test number you control and run `npm.cmd run test:e2e`.

Production requires an explicit provider. Mock mode also requires `ALLOW_MOCK_OTP=true` in production and emits a startup warning. Use this only in an isolated demo environment. Customer sessions expire after 30 days.

### MSG91 and DLT

1. Register the restaurant as a Principal Entity with a DLT operator. Complete PE–TM chain binding for MSG91, register the sender header, and obtain approval for the OTP message content with one code placeholder. [MSG91 DLT process](https://msg91.com/help/dlt-registration-in-india/dlt-process/)
2. In MSG91’s **SMS** dashboard, map the approved header to the DLT Entity ID. Create an SMS template that matches the approved DLT wording and map its DLT content template ID. Name the code variable `VAR1` in the MSG91 template. Copy the **MSG91 SMS template ID** from the template in the dashboard. [MSG91 SMS template documentation](https://docs.msg91.com/en/sms/add-flow)
3. Set `OTP_PROVIDER=msg91`, `MSG91_AUTH_KEY`, and `MSG91_TEMPLATE_ID` in the Vercel environment. If you set `MSG91_SENDER_ID`, the app checks it against the active template’s approved sender. Leave both mock flags off. The app sends its own code through MSG91’s SMS Flow API and handles verification itself. [MSG91 Send SMS API](https://docs.msg91.com/en/sms/send-sms)

Set both Upstash REST variables to use Redis for rolling send limits. With both unset, PostgreSQL enforces the same limits. On Vercel, the app uses the platform’s client-IP header. In local development and environments without that trusted header, requests share one IP budget.

### Deploy in this order

1. Confirm the database target and review `prisma/migrations/20261209000000_add_phone_otp/migration.sql`. Apply migrations **before** deploying the new code. Use `prisma migrate dev` with a development database and `prisma migrate deploy` with the deployed database.

   ```powershell
   npx.cmd prisma migrate deploy
   npx.cmd prisma generate
   ```

2. Set the production MSG91 configuration above and deploy the application to Vercel.
3. Verify one OTP delivery with a number you control and complete a test order. Confirm admin email and password login still works.

## Run locally

Open [http://localhost:3000](http://localhost:3000) after starting the development server. The seeded public table is at [http://localhost:3000/r/seed-restaurant/table/seed-table-1](http://localhost:3000/r/seed-restaurant/table/seed-table-1).

```powershell
npm.cmd run dev
```
