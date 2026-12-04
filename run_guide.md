# Run Guide: RoadDesk, Contractor Grievance Portal

How to run the project on your Windows PC and deploy it to Vercel. The commands are for **PowerShell**,
run from inside `C:\Users\annsh\Documents\k_assignment_2`.

---

## Manual steps checklist

The code is complete. You still have to do these steps yourself, because they need your own accounts and secrets.

| # | Step | Where | Time |
|---|------|-------|------|
| 1 | Install Node.js 20 or newer (if not installed) | your PC | 5 min |
| 2 | Create a free MongoDB Atlas cluster, a database user and network access | mongodb.com | 10 min |
| 3 | Create `.env.local` with your connection string and secrets | project folder | 2 min |
| 4 | Delete the half-installed `node_modules`, then run `npm install` | project folder | 3 min |
| 5 | Run the tests and the app locally, then load the demo data | project folder | 5 min |
| 6 | Push the project to a GitHub repository | github.com | 5 min |
| 7 | Check the `.github/workflows` folder is pushed | GitHub | 1 min |
| 8 | Import the repo in Vercel and add the environment variables | vercel.com | 5 min |
| 9 | Open the live site and click **Load demo data** | browser | 1 min |
| 10 | Add the GitHub secrets so escalation runs every 5 minutes | github.com | 3 min |
| 11 | Turn on your assigned variant (A/B/C/D) | app › Admin › Settings | 1 min |
| 12 | Add this year's festival holidays | app › Admin › Holidays | 3 min |
| 13 | (Real use only) change demo passwords and switch off the test clock | app + Vercel | 5 min |

Each step is explained below.

---

## Step 1: Install Node.js

Check whether it is already installed:

```powershell
node -v
npm -v
```

If `node -v` shows **v20 or higher**, skip to step 2. Otherwise download the **LTS** installer from
https://nodejs.org, install it, then close and reopen PowerShell.

## Step 2: Create the MongoDB Atlas database (free)

1. Go to https://www.mongodb.com/cloud/atlas/register and sign up.
2. **Create a cluster**: choose the free **M0** tier and a region close to you (for example Mumbai, `ap-south-1`).
3. **Database Access** › *Add New Database User*:
   - Authentication: Password
   - Username: e.g. `grievance_app`
   - Password: click *Autogenerate* and **copy it somewhere safe**
   - Role: *Read and write to any database*
4. **Network Access** › *Add IP Address* › **Allow access from anywhere** (`0.0.0.0/0`).
   This is required because Vercel's servers do not have fixed IP addresses.
5. **Database** › *Connect* › *Drivers* › copy the connection string. It looks like:
   ```
   mongodb+srv://grievance_app:<db_password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
   ```
   Replace `<db_password>` with the real password. If the password contains special characters such as
   `@ : / ? # %`, either regenerate a password without them or URL-encode them (e.g. `@` → `%40`).

## Step 3: Create `.env.local`

In the project folder:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Generate two random secrets (run this twice and use one value for each):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Fill in `.env.local`:

```
MONGODB_URI=mongodb+srv://grievance_app:YOURPASSWORD@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=grievance_portal
AUTH_SECRET=<first random value>
CRON_SECRET=<second random value>
ENABLE_TEST_CLOCK=true
```

`.env.local` is in `.gitignore`, so it will **not** be pushed to GitHub. Keep it that way.

## Step 4: Install dependencies

An earlier install attempt stopped halfway, so start clean:

```powershell
Remove-Item -Recurse -Force node_modules
npm install
```

## Step 5: Test and run locally

**Run the tests:**

```powershell
npm test
```

Expected result: `workcal` and `sla` tests pass. The first run of `escalation.db.test.ts` downloads a
temporary MongoDB (~100 MB, needs internet), so it takes a minute or two. Later runs are fast.
If that download is blocked, the suite is **skipped** with a warning. To run it anyway against your
Atlas cluster, point it at a separate test database (the tests wipe the database they use):

```powershell
$env:MONGODB_TEST_URI="mongodb+srv://...same string..."
npm test
```

(The tests write to a database called `gp_test`, not your real `grievance_portal`.)

**Start the app:**

```powershell
npm run dev
```

Open http://localhost:3000. Because the database is empty you will see **First-time setup**. Click
**Load demo data**, then sign in. (You can also run `npm run seed` instead.) This loads the users,
packages and routing, plus **nine sample grievances with seven weeks of history**: escalated, paused,
disputed, resolved, closed and one breached, so the dashboard and lists have something in them.
To load only the configuration with no grievances, run `npm run seed -- --empty`.

Demo logins, all with password **`demo1234`**:

| Email | Role |
|---|---|
| admin@portal.test | Admin |
| abc@contractor.test | Contractor, ABC Infra (PKG-01) |
| xyz@contractor.test | Contractor, XYZ Constructions (PKG-02) |
| pe1@portal.test | Level 1 engineer, PKG-01 |
| pe2@portal.test | Level 1 engineer, PKG-02 |
| ape@portal.test | Level 1 alternate |
| pd@portal.test | Level 2 Project Director |
| ce@portal.test | Level 3 Chief Engineer |

Tip: use a normal window and a private/incognito window side by side to be signed in as two people at once.

**Optional: check the production build:**

```powershell
npm run build
npm start
```

To start the database again from scratch at any time:

```powershell
npm run seed -- --reset
```

**Optional: run the panel scenario end to end.** This builds the app, starts it, and runs the
evaluation script over HTTP: Friday 17:00 before a Monday holiday, a 2-day pause, a server restart,
two servers racing the escalation job, and a contractor trying to read another company's data.

```powershell
$env:E2E_MONGODB_URI="mongodb://localhost:27017"   # or leave unset to use a temporary in-memory MongoDB
npm run test:e2e
```

It uses its own database `gp_e2e` and drops it first, so it never touches `grievance_portal`.

## Step 6: Push to GitHub

1. Create a new **empty** repository on https://github.com/new (no README, no .gitignore).
2. Make sure the hidden `.github` folder is included (see step 7).
3. Then:

```powershell
git init
git add .
git commit -m "Contractor grievance portal"
git branch -M main
git remote add origin https://github.com/Anmol-rocket/RoadDesk-Contractor-Grievance-Portal.git
git push -u origin main
```

Check that `.env.local` is **not** listed on GitHub after pushing.

## Step 7: Check the GitHub workflows are included

The project has two workflows in `.github/workflows/`. Make sure that folder is pushed with the rest of the code. Some file explorers hide folders that start with a dot.

- `escalation-cron.yml` calls the escalation check every 5 minutes. Step 10 sets its two secrets.
- `ci.yml` type-checks, runs every test against a real MongoDB 7, and builds the app on each push. It needs no secrets. Its result shows on the repository's **Actions** tab.

## Step 8: Deploy on Vercel

1. Sign in at https://vercel.com with your GitHub account.
2. **Add New › Project** › import your repository. Vercel detects Next.js; leave the build settings as they are.
3. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `MONGODB_URI` | your Atlas string (same as `.env.local`) |
   | `MONGODB_DB` | `grievance_portal` |
   | `AUTH_SECRET` | a random value (can be the same as local) |
   | `CRON_SECRET` | a random value; note it down for step 10 |
   | `ENABLE_TEST_CLOCK` | `true` (for the evaluation/demo deployment) |

4. Click **Deploy** and wait for it to finish. You get a URL like `https://your-app.vercel.app`.

If you add or change an environment variable later, redeploy: *Deployments › ⋯ › Redeploy*.

## Step 9: Load data on the live site

Open your Vercel URL. If you used a **different** database name than local, you will see
**First-time setup**; click **Load demo data**. If you used the same Atlas database as local, the
demo data is already there and you can sign in straight away.

## Step 10: Make escalation run on its own

`vercel.json` already registers a Vercel Cron job. On the free Hobby plan it can only run **once a
day**, so the GitHub workflow calls the escalation check every 5 minutes instead.

1. GitHub repo › **Settings › Secrets and variables › Actions › New repository secret**. Add two:
   - `APP_URL` = `https://your-app.vercel.app` (no trailing slash)
   - `CRON_SECRET` = the same value you set in Vercel
2. Repo › **Actions** tab › enable workflows if asked › open **escalation-sweep** › **Run workflow**.
   The run should go green.

To test the endpoint yourself from PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri "https://your-app.vercel.app/api/cron/escalate" -Headers @{ Authorization = "Bearer YOUR_CRON_SECRET" }
```

It returns something like `escalated: 0  breached: 0  closed: 0`.

Note: GitHub can delay scheduled runs by several minutes, and it pauses them in repositories with no
activity for 60 days. The app also runs the check whenever someone opens a page, and before any
action on a grievance.

## Step 11: Turn on your variant

Sign in as **admin@portal.test** › **Admin › Settings** › tick the variant Rodic assigned you (A, B, C or D) › **Save settings**.

- **A:** amounts over ₹25 lakh start at Level 2 (threshold editable on the same page).
- **B:** deadlines in working hours (09:30–18:00). This applies to grievances created after you switch it on.
- **C:** one reopen only; a second dispute goes to Level 3 with 3 working days.
- **D:** record leave at **Admin › Leave**; grievances go to the named alternate.

## Step 12: Add holidays

The demo data includes only fixed-date national holidays (26 Jan, 15 Aug, 2 Oct, 25 Dec) for 2026 and 2027.
Add festival holidays (Holi, Diwali, etc.) and state holidays at **Admin › Holidays**.

## Step 13: Before real use (skip for an assignment demo)

- **Admin › Users** › *Edit* each account and set a new password, or deactivate the demo accounts.
- In Vercel, remove `ENABLE_TEST_CLOCK` (or set it to `false`) and redeploy, so nobody can move the clock.

---

## Demo walkthrough for the panel

1. **abc@contractor.test** › *Raise a grievance* › Payment delay on PKG-01, e.g. "RA bill 14 unpaid for 60 days".
   Then start raising "Payment of RA bill 14 still pending": a *Similar grievance* section appears with *Add to this one*.
2. **admin** › *Test clock* › **+1 week**. The log shows "1 escalated". The grievance is now with Priya Nair (Level 2),
   and its officer chain shows Ravi Kumar "Missed the deadline. Escalated".
3. **pd@portal.test** › open it › *Acknowledge* › choose *Internal note* in the composer and add one ›
   choose *Ask for information* and send. The deadline ring turns grey with a pause sign.
4. **admin** › **+1 week**: nothing escalates while it is paused.
5. **abc@contractor.test** › *Send information*. In *Deadlines* the original date is struck through and the
   new one shown, with how many working days it moved. The internal note isn't visible to the contractor
   anywhere: not on the page, in the Excel export or in notifications.
6. **admin** › **+2 weeks** → Level 3. **+2 weeks** again → **Breached** (red ring, red banner).
7. Show **Dashboard** (try the *Table* view and hover the bars), **Notifications** (*In the app* and *Email outbox*),
   **Audit log**, the **Excel export** and the **Acknowledgement letter** PDF.
8. Raise another grievance, resolve it as the officer, then as the contractor *Accept* it with a star rating,
   or *Dispute* it to show the reopen flow.
9. Switch your computer or phone to **dark mode** to show the dark appearance, and open the site on a phone.
10. **Admin › Test clock › Back to real time** when finished.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `MONGODB_URI is not set` | `.env.local` is missing or in the wrong folder; it must sit next to `package.json`. Restart `npm run dev` after editing it. |
| `querySrv ENOTFOUND` / connection timeout | Wrong cluster address, or your network blocks MongoDB. Check Atlas › Network Access includes `0.0.0.0/0`; try a mobile hotspot. |
| `bad auth : authentication failed` | Wrong database user or password in the URI, or a special character in the password that is not URL-encoded. |
| Works locally, 500 error on Vercel | An environment variable is missing in Vercel, or you did not redeploy after adding it. Check *Vercel › Deployments › Logs*. |
| Signed out after a redeploy | `AUTH_SECRET` changed. Sign in again. |
| *Test clock* menu missing on Vercel | `ENABLE_TEST_CLOCK=true` is not set; set it and redeploy. |
| "Setup has already been done" | The database already has users. Sign in, or wipe it locally with `npm run seed -- --reset` (this deletes everything). |
| "No officer is set up for this package and category" | Add a routing row at **Admin › Routing** (new packages start with none). |
| Upload fails with 413 | Vercel limits a request to about 4.5 MB. Keep attachments under 4 MB in total per upload. |
| `escalation.db.test.ts` shows as skipped | The temporary MongoDB download was blocked. Set `MONGODB_TEST_URI` (see step 5). |
| GitHub workflow fails with 401 | `CRON_SECRET` in GitHub does not match the one in Vercel, or `APP_URL` is wrong. |
