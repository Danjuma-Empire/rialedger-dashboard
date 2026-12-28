# RIA Ledger platform dashboard

A private, aggregate-only operator console for signup, workspace, and ledger activity. The app does not display account-level user details or financial amounts.

## Local setup

1. Copy `.env.example` to `.env.local` and set the Supabase project URL, public anon key, and the local backend URL. Never put a Supabase service-role key in this app.
2. Apply the backend migration `supabase/migrations/004_platform_admin_analytics.sql` after the backend's existing migrations.
3. Ensure the intended operator's `profiles.platform_role` is `SUPER_ADMIN` using the existing secure database administration process.
4. Start the backend and dashboard in separate terminals:

   ```bash
   # Terminal 1: from rialedger-backend
   npm install
   npm run dev
   ```

   ```bash
   # Terminal 2: from rialedger-dashboard
   npm install
   npm run dev
   ```

The dashboard signs in through Supabase Auth. A same-origin Next.js API route forwards the bearer token to the backend, which verifies the token and reads the operator role server-side before returning aggregate analytics. A role value supplied by the browser is not trusted.

## Dashboard sections

- **Overview:** registered accounts, signups, active/total workspaces, sales order counts, and daily trends.
- **Signups:** daily signup counts with today, 7-day, 30-day, and all-time totals.
- **Workspaces:** active, total, and recently created workspace counts.
- **Transactions:** daily and total non-voided sales order counts.
- **Activity:** aggregate daily counts for the selected 7- or 30-day window.

The analytics API returns counts and day buckets only; it does not return names, emails, phone numbers, order details, or financial amounts.
