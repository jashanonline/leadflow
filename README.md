# LeadFlow

Capture leads. Track progress. Automate follow-ups.

LeadFlow is a small web app for a team that sells a product. A visitor signs up on the product page, the team sees the new lead in a private dashboard, and the follow-up emails go out by themselves. It is a demo: all people, phone numbers and figures in it are made up, and every email goes to a test inbox on your own computer.

- [Quick start](#quick-start)
- [What it does](#what-it-does)
- [Setup in detail](#setup-in-detail)
- [Emails and the reminder](#emails-and-the-reminder)
- [Database](#database)
- [API](#api)
- [Login and security](#login-and-security)
- [Tests](#tests)
- [Problems we met](#problems-we-met)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

## Quick start

You need [Node.js](https://nodejs.org) 22.12 or newer (it includes npm) and Git. Docker is optional.

```bash
npm install
npm run setup
npm run create-admin
npm run dev:all
```

`create-admin` asks for a name, an email address and a password of at least 12 characters. Then open:

| Page | Address |
| --- | --- |
| Product page | http://localhost:3000 |
| Team login | http://localhost:3000/login |
| Test inbox | http://localhost:8025 |

Stop everything with Ctrl+C.

## What it does

1. **Product page** with a signup form for name, email and phone. The form is checked in the browser and again on the server.
2. **Leads in a database.** Each lead is saved once. A second signup with the same email address is refused.
3. **Team login.** Only team members with an account can open the dashboard or read leads.
4. **Dashboard** with live figures, two charts, and a lead list with search, filter, sorting and pages. The status of a lead is New, Contacted, Purchased or Lost.
   - **Pipeline:** the same leads as a board. Drag a card to another column to change its status.
   - **Lead details:** owner, follow-up date, notes, and a history of who changed what and when.
   - **Follow up today:** the overview lists everyone the team should contact today, and the overdue ones.
   - **Add, edit, export, delete:** add a lead by hand, correct the contact details, download the filtered list as CSV for Excel or Google Sheets, or delete a lead (admins only).
   - **Value, tags and lost reason:** give a lead an amount in dollars and up to 8 tags, and say why a lost one was lost. The pipeline adds up the amounts of each column.
   - **Write email:** send an email from the lead, with saved templates that fill in the names. Answers go to the address of the team member who wrote it.
   - **Calendar and booking:** after signing up, a lead can book a call, move it or cancel it. Everyone sees the times in their own time zone. Both emails, the confirmation and the notice 1 hour before, go out by themselves. Admins set the days, hours and length of a call.
   - **Quotes:** write a quote in the lead. The customer opens the link, prints it or accepts it online. Accepting moves the lead to Purchased and saves the amount.
   - **Automations:** choose a status, a number of days and a template, and the email goes out by itself. Each lead gets each automation once.
   - **Lead score:** open leads get 0 to 100 points and are Hot, Warm or Cold. The lead details show the reasons.
   - **Notifications:** the bell shows new signups, calls, answered quotes and unsubscribes.
   - **Reports:** sales, open value, win rate and waiting time, by source, campaign and owner, for 30 days, 90 days, a year or all time.
   - **Import:** add up to 500 leads at a time from a CSV file. Known email addresses are skipped, and wrong lines are listed with the reason.
   - **Many at once:** select leads in the list to change their status or owner, add a tag, or delete them (admins only).
   - **Team and My Account:** admins add and remove team members and set their role. Everyone can change their own password.
5. **Automatic emails.** The welcome email goes out right after signup. A reminder follows 24 hours later, but only if the lead is still New and has not booked a call. Every email has an unsubscribe link, and nobody who used it gets another email.
6. **Campaign links.** Link to the page with `?utm_source=google&utm_campaign=spring`, and the lead and the reports show where the person came from.

### Technology

| Part | Used for |
| --- | --- |
| Next.js 16 (App Router), React 19, TypeScript | Pages and API |
| Tailwind CSS 4, shadcn/ui, Lucide, Geist font | Design |
| Recharts | Dashboard charts |
| Prisma 7 with SQLite | Database |
| Auth.js (`next-auth` 4), bcryptjs | Login |
| Nodemailer, node-cron, Mailpit | Emails, schedule, test inbox |
| Zod | Checking input |
| Vitest, Playwright | Tests |

## Setup in detail

### Settings

`npm run setup` copies `.env.example` to `.env`, writes a new random secret into it, prepares the database and adds 24 made-up leads. You can run it again at any time. It keeps an existing `.env` and existing leads.

| Variable | Meaning | Default |
| --- | --- | --- |
| `DATABASE_URL` | SQLite file, relative to the project folder | `file:./prisma/dev.db` |
| `NEXTAUTH_URL` | Address of the app | `http://localhost:3000` |
| `NEXTAUTH_SECRET` | Signs the login sessions | made by `npm run setup` |
| `SMTP_HOST`, `SMTP_PORT` | Mail server | `127.0.0.1`, `1025` (Mailpit) |
| `SMTP_USER`, `SMTP_PASS` | Login for the mail server | empty |
| `EMAIL_FROM` | Sender | `LeadFlow <hello@leadflow.test>` |
| `ALLOW_EXTERNAL_SMTP` | Must be `true` before mail can leave this computer | `false` |
| `REMINDER_TEST_MODE` | `true`: reminder after 1 minute. Ignored in production | `false` |
| `TRUST_PROXY` | `true` only behind a proxy that sets `X-Forwarded-For` | `false` |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | For `create-admin` without questions | empty |

`.env` is ignored by Git. Never commit it.

### Commands

| Command | What it does |
| --- | --- |
| `npm run setup` | Settings, database and made-up leads |
| `npm run create-admin` | Creates an admin login, or changes its password |
| `npm run dev:all` | Website, email worker and test inbox together |
| `npm run dev:fast` | The same, with the reminder after 1 minute |
| `npm run dev` | Website only |
| `npm run worker` | Email worker only |
| `npm run mailpit` | Test inbox only |
| `npm run db:migrate` | Applies the database migrations |
| `npm run db:seed` | Adds the made-up leads that are missing |
| `npm run db:studio` | Opens the database in the browser |
| `npm run test` | Unit and API tests |
| `npm run test:e2e` | Builds the app and tests it in a real browser |
| `npm run lint`, `npm run typecheck` | Code checks |
| `npm run build` | Production build |
| `npm run start:all` | Built website, worker and test inbox |

### Team accounts

There is no public registration. Run `npm run create-admin` once for the first admin. Admins add everyone else on the Team page, and can set a new password there. Running the command again for the same email address changes the password and ends that person's older sessions.

To create an account without questions, put `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, run the command, and then remove the password from the file.

## Emails and the reminder

### Test inbox

Mailpit catches every email and shows it at http://localhost:8025. Nothing is delivered to a real person. `npm run dev:all` starts it. The first time, it downloads the official Mailpit release (about 10 MB) into `.tools/` and compares it with a known checksum.

If you prefer Docker, start Mailpit with `docker compose up -d` and then run `npm run dev:all`, which uses the one that is already running.

### See the reminder in 1 minute

1. Stop the app if it is running, then start it with `npm run dev:fast`.
2. Sign up on the product page with made-up details, for example `alex@example.test`.
3. Open http://localhost:8025. The welcome email is there within a few seconds.
4. Leave the lead on New. The reminder arrives after 1 to 2 minutes, because the worker looks once a minute.
5. Sign up a second person and change that lead to Contacted within the first minute. No reminder arrives, and Email Activity shows it as Skipped.

The delay is saved with each lead at signup, so leads from a normal run keep their 24 hours.

### How it works

```mermaid
flowchart TD
    A[Visitor signs up] --> B[Save the lead as New<br/>with a welcome job and a reminder job]
    B --> C[Send the welcome email]
    B --> D[Reminder waits 24 hours in the database]
    D --> E{Worker, every minute:<br/>is it due?}
    E -- no --> D
    E -- yes --> F{Is the lead still New,<br/>without a booked call?}
    F -- no --> G[Skipped]
    F -- yes --> H[Send the reminder]
    C --> I{Accepted by the mail server?}
    H --> I
    I -- yes --> J[Sent]
    I -- temporary problem --> K[Try again after 1, 5, 15 and 60 minutes]
    K --> I
    I -- refused, or 5 attempts --> L[Failed]
```

- The lead and both email jobs are saved in one step, so a lead never exists without its emails.
- The website sends the welcome email right after it answers the visitor. If that fails, the worker does it.
- Every minute the worker also looks for leads that have been in a status long enough for an automation. It starts with leads that reach the status after the automation was switched on, and leaves imported leads alone.
- Before sending, the worker checks again: no email about a cancelled call, a closed quote, or an automation that no longer fits.
- The worker is a separate program. All its state is in the database, so it continues where it stopped. After a restart it first sends what is overdue.
- Before sending, a worker claims the job in the database. Two workers can not take the same job.
- An email that was being sent when a worker stopped is tried again after 5 minutes.
- All times are saved in UTC. The dashboard shows them in your time zone.

## Database

```mermaid
erDiagram
    User |o--o{ Lead : "owns"
    Lead ||--o{ Activity : "has"
    Lead ||--o{ EmailLog : "has"
    Lead ||--o{ Booking : "has"
    Lead ||--o{ Quote : "has"
    Lead ||--o{ Notification : "has"
    EmailTemplate ||--o{ Automation : "is sent by"
    Automation {
        string id PK
        string name
        enum status "the lead stays in it"
        int delayHours
        string templateId FK
        boolean active
        datetime activeFrom
        datetime createdAt
    }
    Booking {
        string id PK
        string leadId FK
        datetime startsAt
        int minutes
        string timeZone "of the lead"
        enum status "BOOKED, CANCELLED"
        string slotKey UK "the start time while booked"
        datetime createdAt
    }
    BookingSettings {
        string id PK "always team"
        boolean enabled
        string days "like 1,2,3,4,5"
        int fromHour
        int toHour
        int minutes
        string timeZone
    }
    Quote {
        string id PK
        int number UK
        string leadId FK
        string items "JSON"
        string note
        int total "US dollars"
        string validUntil "a day"
        enum status "SENT, ACCEPTED, DECLINED, WITHDRAWN"
        string author
        string answeredBy
        datetime answeredAt
        datetime createdAt
    }
    Notification {
        string id PK
        string leadId FK
        string text
        datetime createdAt
    }
    EmailTemplate {
        string id PK
        string name UK
        string subject
        string body
        datetime createdAt
        datetime updatedAt
    }
    Lead {
        string id PK
        string name
        string email UK
        string phone
        string phoneDigits "for searching"
        enum status "NEW, CONTACTED, PURCHASED, LOST"
        enum source "WEBSITE, MANUAL, IMPORT"
        int value "US dollars, optional"
        string tags "like |vip|spring sale|"
        enum lostReason "PRICE, NO_REPLY, COMPETITOR, NOT_A_FIT, OTHER"
        string utmSource "optional"
        string utmCampaign "optional"
        datetime unsubscribedAt "optional"
        datetime statusChangedAt "for the automations"
        string ownerId FK "optional"
        string followUpOn "a day, optional"
        datetime createdAt
        datetime updatedAt
    }
    EmailLog {
        string id PK
        string leadId FK
        enum emailType "WELCOME, REMINDER, PERSONAL, AUTOMATION, BOOKING, QUOTE"
        string slot "empty for welcome and reminder"
        string subject "not for welcome and reminder"
        string body "not for welcome and reminder"
        string replyTo "optional"
        enum deliveryStatus "PENDING, PROCESSING, SENT, FAILED, SKIPPED"
        datetime scheduledAt
        datetime nextAttemptAt
        datetime lockedAt
        datetime sentAt
        int attemptCount
        string errorMessage
        datetime createdAt
    }
    Activity {
        string id PK
        string leadId FK
        enum type "CREATED, NOTE, STATUS, OWNER, FOLLOW_UP, EDITED, EMAIL, BOOKING, QUOTE"
        string text
        string author
        datetime createdAt
    }
    User {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "ADMIN, MEMBER"
        int sessionVersion
        datetime notificationsSeenAt
        datetime createdAt
        datetime updatedAt
    }
    RateLimit {
        string key PK
        int count
        bigint resetAt
    }
```

- One lead has at most one welcome email and one reminder, and any number of personal emails. The database enforces this with a unique rule on `leadId`, `emailType` and `slot`.
- A booked time is unique in the database, so two people can not get the same one.
- Deleting a lead deletes its email records, history, calls, quotes and notifications.
- A template that an automation uses can not be deleted.
- `Activity` is the history. It keeps the author's name as text, so it stays complete when an account is removed.
- Removing a team member keeps their leads, without an owner.
- `followUpOn` is a calendar day without a time zone, so "today" is the reader's own day.
- `RateLimit` counts recent signups, login attempts and password changes.

After changing `prisma/schema.prisma`, create a migration with `npm run db:migrate:dev -- --name what_changed`.

## API

Answers are JSON. Private addresses need the login cookie and answer `401` without it.

| Method and address | Access | Purpose |
| --- | --- | --- |
| `POST /api/leads` | public | Sign up: `{ "name", "email", "phone" }`, and optional `utmSource`, `utmCampaign` |
| `POST /api/unsubscribe` | public | Stop all emails: `{ "token" }` from the link in an email |
| `POST /api/bookings`, `DELETE /api/bookings` | signed link | Book or move a call: `{ "token", "startsAt", "timeZone" }`, or cancel it: `{ "token" }` |
| `POST /api/quotes/answer` | signed link | Answer a quote: `{ "token", "accept", "name" }` |
| `GET /api/leads` | team | List. Options: `q`, `status`, `owner` (`me`, `none` or an ID), `tag`, `sort` (`newest`, `oldest`), `page`, `pageSize` |
| `POST /api/leads/manual` | team | Add a lead: the signup fields and `sendEmails` (`true` or `false`) |
| `GET /api/leads/export` | team | CSV file. Options: `q`, `status`, `owner`, `tag` |
| `POST /api/leads/import` | team | Add up to 500 leads: `{ "rows": [{ "name", "email", "phone", "value", "tags" }] }` |
| `PATCH /api/leads/bulk` | team | Up to 100 leads: `ids`, and any of `status`, `ownerId`, `addTag` |
| `DELETE /api/leads/bulk` | admin | Delete up to 100 leads: `ids` |
| `GET /api/leads/:id` | team | One lead with its emails and history |
| `PATCH /api/leads/:id` | team | Change any of `status`, `ownerId`, `followUpOn`, `value`, `tags`, `lostReason`, `name`, `email`, `phone` |
| `DELETE /api/leads/:id` | admin | Delete the lead |
| `POST /api/leads/:id/notes` | team | Add a note: `{ "text" }` |
| `POST /api/leads/:id/emails` | team | Send an email: `{ "subject", "body" }` |
| `GET /api/slots` | team | Free times in the next 14 days |
| `POST /api/leads/:id/bookings`, `DELETE /api/leads/:id/bookings` | team | Book or move a call: `{ "startsAt" }`, or cancel it |
| `PATCH /api/bookings/settings` | admin | `enabled`, `days`, `fromHour`, `toHour`, `minutes`, `timeZone` |
| `POST /api/leads/:id/quotes` | team | Send a quote: `items` (`text`, `count`, `price`), `note`, `validUntil` |
| `DELETE /api/quotes/:id` | team | Withdraw an open quote |
| `POST /api/automations` | admin | Add one: `name`, `status`, `delayHours`, `templateId` |
| `PATCH /api/automations/:id`, `DELETE /api/automations/:id` | admin | Switch it on or off (`active`), or delete it |
| `POST /api/notifications` | team | Mark all as seen |
| `GET /api/templates`, `POST /api/templates` | team | List templates, or add one: `name`, `subject`, `body` |
| `PATCH /api/templates/:id`, `DELETE /api/templates/:id` | team | Change or delete a template |
| `GET /api/team`, `POST /api/team` | admin | List accounts, or add one: `name`, `email`, `role`, `password` |
| `PATCH /api/team/:id`, `DELETE /api/team/:id` | admin | Change `role` or `password`, or remove the account |
| `POST /api/account/password` | team | Change your own password: `current`, `password` |
| `GET /api/stats` | team | Dashboard figures. Option: `days` (`7` or `30`) |
| `GET /api/emails` | team | Email activity. Options: `q`, `type`, `status`, `page`, `pageSize` |
| `/api/auth/*` | public | Login and logout, handled by Auth.js |

| Code | Meaning |
| --- | --- |
| `201` | Lead saved |
| `401` | Not logged in |
| `403` | The request came from another website, or only an admin may do this |
| `404` | No such lead |
| `409` | Already taken or no longer open: an email address, a time or a quote |
| `415`, `422` | Not JSON, or a field is wrong. `fields` names the fields |
| `429` | Too many tries. Wait and try again |

## Login and security

1. The login form sends the email and password to Auth.js.
2. The password is compared with a bcrypt hash. The password itself is never saved.
3. Auth.js sets a signed cookie that JavaScript can not read. It is valid for 8 hours.
4. Every dashboard page and private API reads the account again. A removed account or a changed password ends access at once.
5. Logout removes the cookie.

Also in place:

- The same message for an unknown email and a wrong password.
- At most 10 login tries for each email address and 50 for each network address in 15 minutes, and a limit on signups.
- Only admins can delete leads and manage accounts. The server checks this, not only the page. Admins can not remove or demote themselves.
- Links for unsubscribing, booking and quotes are signed with `NEXTAUTH_SECRET`. Each works for one person or quote and one purpose, and can not be guessed. Whoever has the link can use it, like with any link in an email. Changing the secret makes older links stop working.
- The CSV export marks text that a spreadsheet would run as a formula.
- Requests that change data are accepted only from the app's own address.
- All database access goes through Prisma, with values kept apart from the SQL.
- Text from the form is escaped on pages and in emails.
- The app listens on this computer only (`localhost`).
- Passwords, secrets, `.env` files and databases are ignored by Git.

## Folders

```
app/            pages and API routes
components/     landing, dashboard, forms and ui (shadcn/ui)
emails/         welcome and reminder templates
lib/            database, login, validation, email engine
workers/        email worker
prisma/         schema, migrations and made-up leads
scripts/        setup, create-admin, mailpit
tests/unit/     unit and API tests
tests/e2e/      browser tests
```

## Tests

```bash
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e
```

- `npm run test` uses its own empty database and a simulated clock. It covers signup, search, status changes, figures, login limits, imports, reports, templates, unsubscribing, bookings in several time zones, quotes, automations, scores, notifications, and the reminder before and after 24 hours, including failures and restarts.
- `npm run test:e2e` starts the built app on port 3100 with its own database and Mailpit, so your own data is not touched. Stop `npm run start` before you run it, because it builds the app again.
- To save time, run two parts side by side after a build: `npx playwright test --shard=1/2`, and with `E2E_RUN=1` in its environment `npx playwright test --shard=2/2`. The second one uses its own ports, database and inbox.

## Problems we met

| Problem | Fix |
| --- | --- |
| Nodemailer 7 had known security problems. | Use version 11 and tell npm to use it for `next-auth` too (`overrides` in `package.json`). |
| The Prisma 6 command line tool depended on packages with known security problems. | Move to Prisma 7. It needs a database adapter and `prisma.config.ts`. Two of its own packages are still raised through `overrides`. |
| npm 11 does not run install scripts by default, so SQLite was not ready. | Allow the four packages that need it, by exact version (`allowScripts` in `package.json`). |
| Vitest did not accept the type package that came with the project template. | Raise `@types/node` to version 24. |
| On a tablet the three feature cards were too narrow, and on a phone the details panel covered only part of the screen. | Found in screenshots. The cards now stack below 1024 px, and the panel fills a phone screen. |
| Letters disappeared from the search box when someone typed slowly. | The box no longer copies the older search from the address bar while someone is typing. A browser test covers it. |
| A database migration stopped with an error on a computer where the app was still running. | The running app kept the SQLite file busy. Stop the app, then run `npm run db:migrate`. No data was lost. |
| The browser tests refused to start because an older test server still used port 3100. | Stop the older server. The tests now always start their own. |

## Troubleshooting

| What you see | What to do |
| --- | --- |
| `DATABASE_URL is missing` | Run `npm run setup`. |
| Port 3000 is already in use | Stop the other program, or run `npm run dev -- -p 3005` and set `NEXTAUTH_URL` to the same address. |
| Login fails although the password is right | Open the app at exactly the address in `NEXTAUTH_URL`. After 10 wrong tries, wait 15 minutes. |
| Emails stay on Pending | The worker or Mailpit is not running. Use `npm run dev:all`. |
| Email Activity says emails are late | Start the worker with `npm run worker`. |
| `no such column` after an update, or a migration fails | Stop the app, run `npm run db:migrate`, and start it again. Your leads stay. |
| The Mailpit download is blocked | Install Mailpit yourself, or use `docker compose up -d`. |
| You want to start again from zero | Stop the app, delete `prisma/dev.db` and the files whose names start with it, and run `npm run setup` and `npm run create-admin`. |

## Known limitations

- It is made for one computer. For the internet it needs HTTPS, a real mail service, and hosting that keeps the SQLite file and runs the worker.
- If the worker stops in the moment between the mail server accepting an email and the database saving that, the email is sent again. Both copies have the same Message-ID.
- The reminder goes out within a minute after the 24 hours are over, not on the exact second.
- Every team member sees all leads. The owner says who is responsible and does not limit access.
- There is no "forgot password" email. An admin sets a new password on the Team page.
- On phones and tablets, use the status menu on a card. Dragging needs a mouse.
- When two people edit the same field of a lead at the same time, the later save wins. Both changes are in the history.
- Amounts are whole US dollars. There is one amount for each lead.
- The reports are about leads that arrived in the chosen period, not about sales closed in it. "Time to first change" measures until the status changes for the first time.
- There is one calendar for the whole team, so one call at a time. It does not connect to Google Calendar or Outlook.
- Cancelling a call sends no email. The team member tells the lead.
- Quotes have no tax line, and accepting one does not take a payment. Typing a name is not a certified signature.
- Everyone on the team can change the templates.
- The chart groups signups by days in UTC.
