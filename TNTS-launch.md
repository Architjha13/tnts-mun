# TNTS MUN | Public launch and operations

This is the setup order for a new installation. For the TNTS MUN project already created, skip the completed project, SQL and key steps. Do not rerun the schema on an existing database. The public site uses Next.js on Vercel and Supabase Auth and Postgres in Mumbai. The old private demo is separate. No sample accounts, registrations, dates or login PINs are carried across.

## Season controls

The [First-Drop waitlist](https://tnts-mun.vercel.app/#waitlist) accepts one entry per email while delegate registration is paused. Use [Admin > Waitlist](https://tnts-mun.vercel.app/dashboard/admin?tab=waitlist) to search or export contacts. The team is responsible for sending any launch alerts. The portal does not send messages or allot seats automatically. Before reopening, review the priority list and plan your first round of allotments. Reopening hides the public form. Existing entries remain available to admins.

The contact link uses `OFFICIAL_CONTACT_EMAIL` in `app/landing/community.tsx`. Verify mailbox delivery separately.

Secretariat applications are open at [the public form](https://tnts-mun.vercel.app/secretariat-apply). The [admin tab](https://tnts-mun.vercel.app/dashboard/admin?tab=secretariat) supports filtering, status changes and export of the full list. Keep exported files private. Applications are separate from accounts. Verify the person independently before granting any role.

New delegate registrations and delegate edits are paused. Existing users can log in. No new Vercel settings are required. For a new database, run the four files in step 1 in order.

To reopen delegate intake later, prepare actual committees under **Admin > Conference**, check **Accept registrations** for approved committees and confirm the intake date. Only at launch, remove the two pause policies below in Supabase SQL Editor and deploy with `delegatesOpen` set to `true` in `lib/season.ts`. The other access rules remain in force.

```sql
begin;
drop policy season_pause_new on public.registrations;
drop policy season_pause_edits on public.registrations;
commit;
```

## 1. Create Supabase and configure email

1. Open [Supabase](https://supabase.com/dashboard) and select your free organization. Choose **New project**, enter **TNTS MUN Portal**, generate a long database password and save it in a password manager. Pick Mumbai, ap-south-1. Wait for the project to be healthy. Check the price before confirming.
2. For a fresh database only, open **SQL Editor**, choose **New query**, paste the whole `supabase/TNTS-setup.sql` file, and click **Run**. It creates five tables, policies, restricted column permissions, a profile trigger, health query, roster and CSV functions. Next run `supabase/migrations/create_secretariat_applications.sql` once to add the applications table, review policies, export and delegate pause. Then run `supabase/migrations/create_waitlist.sql` for waitlist entries and the protected search and export functions. Finally run `supabase/migrations/upgrade_secretariat_applications.sql` to install the new dossier checks. Keep `tnts_private` out of the Data API's exposed schemas. Keep the Data API enabled for `public`. Verify the following in SQL Editor.

```sql
select public.health_check();
select tablename, rowsecurity from pg_tables where schemaname = 'public';
select has_column_privilege('authenticated','public.profiles','role','update');
select has_table_privilege('anon','public.registrations','select');
```

Expect 1, five tables with RLS true, then false and false.

3. Go to **Authentication > Sign In / Providers**. Enable email and password and allow new users. Leave anonymous and unused providers off. For immediate sign-in after signup, turn **Confirm email** off under user signups and save. Under **Email**, set the password minimum to 10. Supabase enforces the server password policy and bcrypt hashing. The app accepts symbols including `<`, with a 72-byte maximum. The example on screen is public. Never use it as a real password.
4. With confirmation off, a signup does not prove that the person controls the mailbox. Verify staff through a separate trusted channel before promoting accounts. For stronger verification use custom SMTP and enable confirmation. The existing signup code accepts a session immediately or displays the confirmation instructions when no session is returned. No password is stored in a profile, application, CSV or localStorage.
5. To deliver reset or confirmation emails to delegates, configure **Authentication > SMTP Settings** before launch. Supabase's default mailer is limited to project team recipients and 2 emails per hour across the project. Disabling signup confirmation avoids that send for new accounts. It leaves password reset dependent on email delivery. Review **Authentication > Rate Limits**, including the per-IP limits for participants on a shared school network. Browser auth requests go straight to Supabase so all visitors do not share one Vercel function IP.
6. Optional provider setup with [Resend](https://resend.com/docs/send-with-supabase-smtp). Verify a sending domain, publish the DNS records Resend gives you and wait for verification. Create a sending key. In Supabase enable custom SMTP, set a sender address on that domain and the sender name **TNTS MUN**. Set host `smtp.resend.com`, port `465`, username `resend`, and password to the Resend key. Store that key only in the SMTP settings. Disable link tracking for auth mail. Check current provider quotas and test delivery to a non-team address before announcing registrations. A sending domain may cost money. An alternative SMTP provider works too.
7. In **Connect** copy the project URL and the publishable key beginning with `sb_publishable_` from **Settings > API Keys**. Do not copy a legacy service key, secret key or database password into this app. Keep the default Supabase confirmation and recovery templates using the confirmation URL. For local tests add the two callback URLs in step 5 now.

[Supabase password security](https://supabase.com/docs/guides/auth/password-security) · [Rate limits](https://supabase.com/docs/guides/auth/rate-limits) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Auth settings](https://supabase.com/docs/guides/auth/general-configuration)

## 2. Assign real staff roles

Create an account at `/signup` or `/register`. The server assigns the delegate role. The account does not reserve a seat. Sign in at `/login`. Account access stays open during the registration pause. For existing users use the UUID of their verified account. An account and a conference registration are separate. Staff need only an account.

Open **Authentication > Users**. Check the exact UUID for the person and independently confirm they own the account, especially when confirmation is off. A familiar name or an email typed at signup is insufficient. Never promote an unknown pre-existing account. In **Table Editor > public > profiles**, match the UUID. Edit only `role`, then save. Use a dedicated staff account for administrative work.

| Role | Destination | Access |
| --- | --- | --- |
| delegate | /dashboard/delegate | Own registration, portfolio, guides and schedule |
| executive_board | /dashboard/executive_board | Assigned committee, names and allotted seats only |
| secretariat | /dashboard/secretariat | Own tasks, training, guides and schedule |
| admin | /dashboard/admin | Registrations, allotments, conference settings, department progress and CSV |

SQL Editor alternative, one person at a time. Replace the UUID in quotes and run only the statement you need. The committee ID appears under **Admin > Conference** once you create a committee. Use `returning` to check that exactly one expected account changed.

```sql
update public.profiles set role='admin', committee_id=null
where id='YOUR_VERIFIED_AUTH_UUID' and role='delegate' returning id,role;

update public.profiles set role='secretariat', committee_id=null
where id='VERIFIED_SECRETARIAT_UUID' and role='delegate' returning id,role;

update public.profiles set role='executive_board', committee_id='COMMITTEE_UUID'
where id='VERIFIED_EB_UUID' and role='delegate' returning id,role,committee_id;
```

To revoke an appointment set role back to `delegate` and clear committee_id together. Revoke affected sessions as well if an account was compromised. There is no public role selector. Log out and log in to check routing.

## 3. Photos, configuration and the local production build

Use Node.js 24 LTS and Git. Unzip the project. In Windows PowerShell open the folder containing package.json and run the commands below.

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the step 1 values, and `NEXT_PUBLIC_SITE_URL=https://tnts-mun.vercel.app` even for local builds. Start email confirmation and password reset tests on the live HTTPS site so the browser has the correct verification cookie. Keep production keys separate from test projects. The publishable key is intentionally visible in the browser. Postgres policies enforce access.

| Optional variable | What to put there |
| --- | --- |
| RECAP_URL | One public YouTube or Vimeo URL. Only the approved embedded player loads. |
| WHATSAPP_COMMUNITY_URL | Official https://chat.whatsapp.com/ invite. Leave blank to keep the coming soon card. |
| SUMMIT_DATES, SUMMIT_VENUE | Approved wording for Edition II |

The official logo is included at `public/images/tnts-logo.webp`. Instagram and LinkedIn are set in `lib/media.ts` for the community and footer. The reel, counters and scroll effects respect the device motion setting. Never commit a personal invite that should remain private. Confirm permissions to publish participant photos and use a registration privacy notice suitable for your event.

All 14 supplied WebP photos and their smaller thumbnails are included. The full filename table is in `Photo-map.md`. In the repo use `public/images/gallery/`. The URL begins with `/images/gallery/`. The lightbox opens the full-size file. The moving reel and grid use thumbnails with the same names under `thumbs/`. To reprocess the original uploads, place them outside the repo in a sibling folder called `originals`, then run `node scripts/gallery.mjs ../originals` after installing dependencies. If you only change existing full-size photos run `node scripts/gallery.mjs`. Do not add video files.

```powershell
npm ci
npm run check
npm test
npm run build
npm start
```

Open [localhost](http://localhost:3000). The local app connects to the configured database. Never enter sample data into someone's real account. Tests use a disposable local Postgres database with a small Auth schema fixture. They cannot prove mail delivery. Stop the server with Ctrl+C. For editing, run `npm run dev`.

## 4. Push to a private GitHub repository

Start from the unzipped source root, not the parent folder. Only use these commands for a new repository. If your repo already exists, check its branch and remote before pushing. Use a personal GitHub account if you want to use Hobby with a private repo.

1. Install [Git](https://git-scm.com/downloads) and the [GitHub CLI](https://cli.github.com/). In PowerShell sign in to your own GitHub account. Use the browser option.
2. Check the staged files. The list should contain `.env.example`. It should exclude `.env.local`, credentials, participant data, CSVs, build output and node_modules.
3. Run the publish command only after the file check.

```powershell
gh auth login
git init -b main
git add .
git status --short
git check-ignore .env .env.local
git commit -m "Launch TNTS MUN portal"
gh repo create tnts-mun --private --source=. --remote=origin --push
gh repo view --json visibility,url
```

Expect **PRIVATE**. If the repository already exists, skip the create command. A fresh clone of a private repo is still private when its built website is public. Avoid putting the gallery into a public repo. [GitHub instructions](https://docs.github.com/en/repositories/creating-and-managing-repositories/adding-locally-hosted-code-to-github).

## 5. Deploy to Vercel and configure the callbacks

**Existing installation**. This site was deployed directly to [the Vercel project](https://vercel.com/a269jha-9079/tnts-mun). To enable automatic future deployments, open that project's **Settings > Git > Connect Git Repository**. Select the private repository from step 4, allow Vercel access to that repository and use main for production. Do not create a second project for the same site.

**From scratch**. For personal or non-commercial use, choose [Hobby](https://vercel.com/docs/plans/hobby). Under **Add New > Project** import the private repository. Choose Next.js, the root directory with package.json, Node.js 24.x, and leave the Next.js output directory at its default. Use Mumbai for the function region if available. Leave the source private. Add the following under **Settings > Environment Variables** for Production before building.

| Name | Production value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Project URL from step 1 |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | The publishable key from step 1 |
| NEXT_PUBLIC_SITE_URL | https://tnts-mun.vercel.app or your actual production origin |

Add the optional variables from step 3 when ready. Use a separate test project for previews if needed. Click **Deploy** and wait for **Ready**. If the assigned hostname differs, update NEXT_PUBLIC_SITE_URL and redeploy. Changes to environment variables need a new build. Review the public homepage in a signed-out browser. The login page should not say that the database is disconnected.

**Required Supabase dashboard settings**. Open [Authentication > URL Configuration](https://supabase.com/dashboard/project/gknxpdvaoicoqngfwyfz/auth/url-configuration). Set the Site URL to `https://tnts-mun.vercel.app`. Add each exact entry below to the Redirect URLs and save. Substitute your own origin on other deployments. Remove any localhost entries from production. Avoid broad wildcards.

```text
https://tnts-mun.vercel.app/auth/callback
https://tnts-mun.vercel.app/auth/recovery
```

After any domain change, update NEXT_PUBLIC_SITE_URL, the Supabase settings and the monitor. Keep default email links using Supabase's ConfirmationURL. Supabase returns a one-time code. The PKCE verifier is specific to the device and browser where the flow started. Password reset must open in that same browser. The app directs each verified account to the dashboard for the role stored in profiles. Old links may still have the old redirect, so request a fresh email.

For a custom email template that also works across devices, use these exact HTTPS links. Keep the default `{{ .ConfirmationURL }}` if you prefer the same-browser code flow. Do not put a local URL in either template.

```html
<!-- Confirm signup -->
<a href="https://tnts-mun.vercel.app/auth/callback?token_hash={{ .TokenHash }}&amp;type=email">Confirm your email</a>
<!-- Reset password -->
<a href="https://tnts-mun.vercel.app/auth/recovery?token_hash={{ .TokenHash }}&amp;type=recovery">Reset password</a>
```


[URL allowlist](https://supabase.com/docs/guides/auth/redirect-urls) · [Vercel environment variables](https://vercel.com/docs/environment-variables) · [Git deployments](https://vercel.com/docs/git)

## 6. Monitor the database

First open [the production probe](https://tnts-mun.vercel.app/api/health). It should return HTTP 200 and `{"status":"ok"}`. Both GET and HEAD run an uncached read of the Postgres health function. The function reads a constant and exposes no delegate information. Missing settings, a failed query or a timeout return 503. HEAD has no response body.

1. Open [UptimeRobot](https://uptimerobot.com/). Choose **New monitor > HTTP(s)**.
2. Enter **TNTS database** and `https://tnts-mun.vercel.app/api/health`. Keep HTTPS checks on, set your email as the alert contact and save.
3. Use the interval offered by Free. Its documented interval is five minutes. I could not verify a 72-hour option on Free. Confirm that the monitor shows **Up** and that you can receive an alert.
4. If a less frequent check is more important than outage alerts, you can use a Vercel Cron instead. Add the JSON below as `vercel.json` at the root and redeploy. It requests the endpoint at approximately 06:00 UTC on days 1, 4, 7 and so on. It resets each month, so the interval can be shorter than 72 hours. Skip this when UptimeRobot is running. Cron alone does not deliver outage alerts.

```json
{ "crons": [{ "path": "/api/health", "schedule": "0 6 */3 * *" }] }
```

A monitor reports downtime. A successful check is not a guarantee of continued service. Free Supabase projects can be paused for low activity over seven days. Watch project emails, check quotas and use **Restore** from the dashboard if necessary. Neither provider guarantees continuous operation on these plans. Keep independent backups.

[UptimeRobot intervals](https://help.uptimerobot.com/en/articles/11360876-what-is-a-monitoring-interval-in-uptimerobot) · [Supabase pause policy](https://supabase.com/docs/guides/platform/free-project-pausing) · [Vercel Cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)

## 7. Check the public site before sharing registration

During the pause, check that **Opening Soon** appears on the home page and `/registration`. Open **Secretariat Applications** from the header and test the form in an isolated environment. Check that a duplicate email is blocked, both preference filters work, the status persists and the full CSV includes applications outside the chosen filter. Run the delegate signup and registration checks below in staging with delegate intake enabled, or when it reopens.

- [ ] Open the home page on a phone and a desktop. Start in dark mode, switch to light, reload, visit Login and switch back. Check all 14 photos, arrow keys, close button and Escape. Check the social links and embedded player once configured.
- [ ] Sign up with an account you control. Keep the first account for administration. Confirm the UUID in Authentication and assign the admin role using step 2. Log out and back in. The public Login page must have only email and password, with no role picker. Never use the placeholder password.
- [ ] Under **Admin > Conference**, add the actual committees, agenda and HTTPS guide links. Check **Accept registrations** only for approved committees. Publish itinerary sessions in IST. Registration remains closed until a committee is accepting applications. Confirm the real event dates and location before setting their environment variables.
- [ ] In a separate browser use another account you control for a delegate. No real participant information is needed for testing. With confirmation off, signup should open the delegate dashboard immediately. With confirmation on, complete the email step. Try a bad password, an empty field and mismatched passwords.
- [ ] Submit an application. Check that the delegate cannot see other users, open the admin view or change role. As admin request a correction, resubmit as delegate, then approve and allot a portfolio. Refresh the delegate dashboard and verify the same committee, guide and portfolio. Confirm that a duplicate seat is refused and that only the assigned board can see this seat.
- [ ] Assign one secretariat task and one training lesson. Check completion from the assigned user, then verify the updated totals under Departments. Log in as a board member and confirm only their own committee roster appears.
- [ ] As admin click **Export CSV**. Store it in an encrypted folder. Match the row count to the profiles table and the populated registration timestamps to the registrations table. Include a sign-up without an application in this check. The file omits passwords, tokens and password hashes. It is an account and registration export, not a restorable Auth or full database backup. Potential spreadsheet formulas are escaped.
- [ ] With SMTP configured, request a reset, open the newest email link in the same browser and save a new password. Check the old password fails and the new password works. Confirm sign-out protects the dashboard on reload. Test signed-out redirects, an unknown route, and the health endpoint.
- [ ] Get permission for the published media and publish accurate information on how the team will use, retain and remove registration data. Restrict staff access and back up data regularly. Do not open registration for real people until the checks pass.

## Source map

| Location | Purpose |
| --- | --- |
| app/landing, lib/gallery.json, lib/media.ts | Home, lightbox, recap and social links |
| app/layout.tsx, app/globals.css, proxy.ts | Theme before first paint, page metadata, security headers and session refresh |
| app/login, app/signup, app/register, app/registration, app/forgot-password, app/reset-password, app/auth | Supabase Auth and fixed callbacks |
| app/dashboard, lib/db.ts, lib/model.ts | Server role checks, registration, allotment, committees, tasks and validation |
| app/api/health, app/api/export, lib/csv.ts | Database probe and admin download |
| supabase/TNTS-setup.sql, tests | SQL Editor script and isolated regression checks |
| public/images/gallery, scripts/gallery.mjs | Optimized photos and a repeatable thumbnail command |

