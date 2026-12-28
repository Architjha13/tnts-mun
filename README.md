# The Near Touch Summit

Next.js App Router, Supabase Auth and PostgreSQL, Vercel hosting. Use Node 24 and npm.

Read [TNTS-launch.md](TNTS-launch.md) for the seven launch steps, callback settings and live checklist. [Photo-map.md](Photo-map.md) lists the 14 supplied WebP uploads. The [SQL Editor script](supabase/TNTS-setup.sql) is for an empty project. It is already installed on the current TNTS project.

```sh
npm ci
cp .env.example .env.local
# Set the Supabase URL and publishable key before starting the app.
npm run check
npm test
npm run build
npm start
```

For editing use `npm run dev`. The site uses the Supabase publishable key, RLS and the current user's session. It requires no database password or service key. Never commit environment files, exported participant data or builds. New accounts default to delegate.

## Chapter I archive and account access

- `/#secretariat` opens the Darkroom Deck. The ordered credits, original filenames and WebP paths are in `src/data/secretariat.ts`. Keep full 1080 by 1350 prints in `public/images/secretariat` with matching 156 by 195 files in `thumbs`.
- `/signup` creates accounts and `/login` signs users in. Email links return to `/auth/callback`. `/register` accepts Chapter II entries without requiring an account. `/registration` redirects there.
- The header shows **Admin Portal** only for the admin profile role. Role checks also run on the server. Sign-up sends only the name in user metadata.

## Edition II

- While delegate intake is paused, **Opening Soon** links to `/#waitlist`. A waitlist entry saves launch contact details only. It creates no account, registration or seat. The form confirms on screen. New members get an email with a signed unsubscribe link. Use the Announcements tab for future releases.
- **Admin > Waitlist** at `/dashboard/admin?tab=waitlist` shows the total. Search checks name, email and WhatsApp via a server action. The export includes the whole list. Only admins can read or delete rows. Limit access to downloaded contact lists.
- Update `OFFICIAL_CONTACT_EMAIL` in `app/landing/community.tsx` for the footer mailbox. The optional WhatsApp community invite is separate from the waitlist. Edit the two conference days and FAQ in `src/data/weekend.ts`.
- The Google Fonts Unbounded and JetBrains Mono are self-hosted through next/font with licenses in public. Lenis loads only on fine-pointer desktops with motion enabled. Test the first visit in a new browser session, then reload to skip the curtain. Use Replay Intro in the footer for another viewing.

- The public Secretariat form is at `/secretariat-apply`. No account is needed. Each email can apply once. The status starts at pending. The five stages end with a 1.5 second hold. After submission, save the candidate pass before leaving. The pass omits email, phone, gender and birth date.
- Use `/dashboard/admin?tab=secretariat` to review applications. Search by application code or filter by either department preference, review status, state, strongest area, time commitment and travel. Open an applicant to read the answers. Export CSV includes all applications independent of those filters. Accepting an application never grants a staff role.
- For a new Supabase project, run the baseline setup above and then [the Secretariat migration](supabase/migrations/create_secretariat_applications.sql) followed by [the waitlist migration](supabase/migrations/create_waitlist.sql) and [the dossier migration](supabase/migrations/upgrade_secretariat_applications.sql). Then apply [security and email delivery](supabase/migrations/security_hardening_and_emails.sql) followed by [Launch Control](supabase/migrations/chapter2_launch_control.sql) and complete the server settings below.
- Use [Launch Control](TNTS-launch.md#season-controls) at `/admin` to prepare and release Chapter II. Keep the legacy registration policies in place. Chapter I committees in `src/data/committees.ts` are independent.

## Secretariat HQ

After Launch Control apply [the HQ migration](supabase/migrations/secretariat_hq_and_tasks.sql). Keep email confirmation enabled in Supabase Auth. HQ uses the confirmed Auth email and the active roster, never signup metadata. Existing admin and executive board roles remain separate.

- Under **Secretariat Applications** select **Grant HQ Access** for an accepted applicant. Alternatively use **HQ & Tasks** to add a member manually. Granting access and sending a result email are separate decisions.
- An existing confirmed account links on grant. A new account links on email verification or sign-in. The member uses `/hq`. Revocation blocks subsequent requests immediately and returns a linked Secretariat profile to delegate. Changing the account email deactivates the old link. Verify the new email before granting again.
- Assign to one member for individual submissions. A department task has one shared submission and review status. Enter due times in India Standard Time. Only admins can complete tasks or return them for revision.
- Gmail quota is shared with existing email flows. Task notifications and reminders have a one-hour cooldown per task from the last reserved attempt. The timestamp records an attempt, not inbox delivery. Access messages have a separate one-hour cooldown per roster entry.
- Admin preview at `/hq` shows all tasks and notices read-only. Use `/admin?tab=hq` to manage them. The older dashboard training area stays separate.

## Chapter II email operations

- Use Node 24 server routes. Keep `GMAIL_USER` set to the official TNTS Gmail account. Store its app password in `GMAIL_APP_PASSWORD`. Add the approved private chat.whatsapp.com invite as `SECRETARIAT_WHATSAPP_URL` before sending acceptance messages. Redeploy after changing Vercel settings.
- Generate two independent 48-byte random values encoded as hex for `TNTS_MAIL_KEY` and `EMAIL_UNSUBSCRIBE_SECRET`. Keep both server-only. The former authenticates only form intake and the mail dispatcher. The latter signs unsubscribe links. Rotating the latter invalidates existing links. Neither replaces the admin session. No service-role key is required.
- On a fresh installation, compute the SHA-256 hex digest of the UTF-8 key string on a trusted host. In SQL Editor run the statement below with the digest. Never paste the key itself into SQL. Without this row, intake stays closed. Verify that the private schema is excluded from the Data API.

```sql
insert into tnts_private.mail_config(digest,enforce_gateway)
values(decode('<SHA256_HEX>','hex'),true)
on conflict(singleton) do update set digest=excluded.digest,enforce_gateway=true;
```

- Sign in as admin at `/admin?tab=announcements`. Test messages go to the official mailbox. Confirm the audience before sending. Keep the page open for batches of five. Pause or close it to stop after the current batch. Resume the same announcement to process only queued recipients. Identical content is deduplicated. The app reserves at most 350 broadcasts, 380 public confirmations and 450 total attempts in a rolling 24 hours. Gmail may also count other traffic on the account.
- The dashboard reports Gmail acceptance, not inbox placement. An unconfirmed SMTP response stays unresolved to avoid duplicate delivery. Check Sent before manually following up. A missing setting, a limit or a failed send never deletes a submission. After fixing configuration, reopen the applicant and confirm the decision to send a previously unsent result. Acceptance never changes the applicant's portal role.
- Waitlist CSV includes unsubscribe dates for auditing. Use the sender to automatically exclude unsubscribes. Preserve suppression records. Keep applicant exports private.

## Deployment checks

The release was checked with TypeScript and the production compiler. A disposable Postgres database tested a forged role at sign-up, column permissions, access across accounts, application edits, changes requested, approval, allotment, duplicate seats, board scope, assigned tasks, revocation and a 1,002-account CSV query. Additional tests cover form constraints, photo dimensions and metadata, embedded video providers and CSV escaping.

These tests do not sign up real users or read private production data. Complete the manual checklist in the launch guide before using real delegate information.
