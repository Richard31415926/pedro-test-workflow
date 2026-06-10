# PEDro Workflow Automation

Production-oriented internal PEDro workflow application built as a clean MVP with:

- `Next.js` App Router
- `PostgreSQL`
- `Prisma`
- secure admin login
- token-based candidate flows
- pre-test candidate registration stored in the app database
- post-pass PEDro rater application flow that replaces the old REDCap survey
- database-driven test versions
- automated scoring
- email draft generation
- certificate PDF generation
- follow-up and second-test workflow support

## Quick local demo on macOS

This is the simplest way to run the full system locally.

### What you need first

You only need one thing installed manually:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

Docker Desktop cannot be safely installed by this repository script because macOS requires an interactive installer and system permissions. You should:

1. Download Docker Desktop from the link above.
2. Install it.
3. Open Docker Desktop once.
4. Wait until Docker says it is running.

### How to download the project without Git

1. Open the GitHub repository page.
2. Click the green `Code` button.
3. Click `Download ZIP`.
4. Open the downloaded ZIP in Finder.
5. Open the extracted folder.

### Start the full PEDro system

The easiest option is to double-click:

- `Run PEDro Local Demo.command`

If macOS warns that the file is from the internet:

1. Right-click `Run PEDro Local Demo.command`
2. Click `Open`
3. Click `Open` again

This starts:

- PostgreSQL
- the PEDro web app
- the background worker
- the reminder scheduler
- Nginx on `http://localhost:3000`

The first run can take several minutes because Docker images need to be built.

This local demo stack uses:

- `http://localhost:3000` for the browser entry point

It does **not** use `http://localhost:3002`.

On macOS, the script will try to open the admin login page automatically. If that does not happen, open it manually in your browser.

### Manual Terminal fallback

If double-clicking is blocked, open Terminal and run:

```bash
cd ~/Downloads/pedro-test-workflow-main
./Run\ PEDro\ Local\ Demo.command
```

If the ZIP folder has a different name, replace `pedro-test-workflow-main` with the actual extracted folder name.

### Login details

- Admin login: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)
- Default admin email: `admin@example.com`
- Default admin password: `ChangeMe123!`

Important:

- `localhost:3000` is for the packaged local demo stack started by the `.command` script or `docker-compose.demo.yml`
- `localhost:3002` is only used for manual development mode when running `npm run dev -- --port 3002`

### Stop the local demo

Double-click:

- `Stop PEDro Local Demo.command`

Or run:

```bash
cd ~/Downloads/pedro-test-workflow-main
./Stop\ PEDro\ Local\ Demo.command
```

## What is included

- Admin dashboard, candidates, attempts, test versions, invitations, email templates, emails, certificates, audit logs
- Candidate first-test submission flow
- Candidate pre-test registration flow
- Candidate follow-up flow for 6-10 errors
- Candidate second-test flow
- Post-pass rater-network application flow with internal token links
- FileMaker Data API integration layer with env-based configuration and stored sync status
- Reusable backend services for scoring, template rendering, certificate generation, and workflow event logging
- Seed data based on the supplied PEDro workbook and email/certificate reference files

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Start PostgreSQL.

Preferred option:

```bash
docker compose up -d
```

If you already have PostgreSQL locally, make sure it matches the connection string in `.env`.

3. Apply the initial migration:

```bash
npx prisma migrate deploy
```

4. Seed the database:

```bash
npm run db:seed
```

5. Start the app:

```bash
npm run dev -- --port 3002
```

6. Open [http://localhost:3002/admin/login](http://localhost:3002/admin/login)

Default seeded admin:

- email: `admin@example.com`
- password: `ChangeMe123!`

## Mail configuration

Base `.env` is set up so local development defaults to Mailpit:

```bash
MAIL_PROVIDER="mailpit"
MAIL_FROM="PEDro <pedro@localhost>"
SMTP_HOST="localhost"
SMTP_PORT="1025"
SMTP_SECURE="false"
SMTP_IGNORE_TLS="true"
SMTP_USER=""
SMTP_PASS=""
```

Mailpit web UI:

```bash
http://localhost:8025
```

Keep secrets in `.env.local`, for example:

```bash
RESEND_API_KEY="your_resend_api_key"
RESEND_FROM="PEDro <your-verified-domain@example.com>"
```

To switch real sending to Resend, add this to `.env.local` and restart the app:

```bash
MAIL_PROVIDER="resend"
```

Candidate-facing email delivery mode can be switched independently of the mail provider:

```bash
CANDIDATE_EMAIL_DELIVERY_MODE="admin_forward"
CANDIDATE_EMAIL_FORWARD_INBOX="sph.pedro@sydney.edu.au"
```

Modes:

- `admin_forward`: candidate messages are delivered to the PEDro inbox so staff can manually forward them, while the system still logs the intended recipient and message content
- `direct`: candidate messages are delivered straight to the candidate email address

## FileMaker configuration

The post-pass rater application is always stored in PostgreSQL first. FileMaker sync is best-effort:

- if FileMaker env vars are not configured, the submission is stored locally with sync status `NOT_CONFIGURED`
- if FileMaker is configured but the request fails, the submission is stored locally with sync status `FAILED`
- if the API call succeeds, the application stores the returned FileMaker record id and sync status `SYNCED`

Environment variables:

```bash
FILEMAKER_BASE_URL="https://your-filemaker-host"
FILEMAKER_DATABASE="YourDatabaseName"
FILEMAKER_LAYOUT="YourLayoutName"
FILEMAKER_USERNAME="api-user"
FILEMAKER_PASSWORD="api-password"
FILEMAKER_API_VERSION="vLatest"
FILEMAKER_FIELD_MAP_JSON='{"first_name":"FirstName","last_name":"LastName"}'
```

`FILEMAKER_FIELD_MAP_JSON` must map every internal application payload key to a concrete FileMaker field name. The live field names and layout names are still required before sync can be fully tested.

Notes:

- If you use `onboarding@resend.dev`, Resend only allows sending to the email address that owns the Resend account.
- To send to arbitrary recipients, verify your own domain in Resend and use that domain in `RESEND_FROM`.

## Helpful scripts

```bash
npm run build
npm run lint
npm run db:generate
npm run prisma:studio
npm run worker
npm run certificate:build-template
npm run loadtest:ready
npm run loadtest:public
npm run loadtest:login
```

## Production deployment

For production, use the included `Dockerfile`, `docker-compose.prod.yml`, and `nginx/default.conf`.

The intended production shape is:

- `nginx` in front of the app for buffering, basic rate limiting, and connection handling
- `node .next/standalone/server.js` running the built Next.js application
- a separate `worker` process for certificate generation, email delivery, and queued background jobs
- `postgres` as a separate service
- a separate `scheduler` service that queues reminder processing every 15 minutes

Preview the production compose config:

```bash
docker compose -f docker-compose.prod.yml config
```

Run the full production stack:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

For a simple local test stack that does not require Node.js or Git on the host machine, use:

```bash
./Run\ PEDro\ Local\ Demo.command
```

Required production environment variables in addition to the existing ones:

```bash
INTERNAL_JOB_SECRET="replace-with-a-second-long-random-string"
```

Security changes now included:

- database-backed admin sessions
- single active session per admin account
- login throttling for failed admin sign-ins
- super-admin-only access for admin account management and system settings
- origin checks for admin write APIs
- request throttling for public form submissions
- honeypot and minimum-completion-time checks on public forms
- security response headers
- Nginx rate limiting for the admin login endpoint
- queued background processing for certificate generation and outbound email delivery

Health endpoints:

- `GET /api/health/live`
- `GET /api/health/ready`

Background jobs:

- user requests now enqueue:
  - pass-outcome processing (certificate + pass email draft)
  - actual email sending after admin approval
  - admin reminder notifications
- the worker drains queued jobs from PostgreSQL
- the scheduler queues reminder processing repeatedly

Operational scripts:

```bash
./scripts/ops/backup-postgres.sh
./scripts/ops/restore-postgres.sh /path/to/backup.sql.gz
```

Load testing:

```bash
LOADTEST_BASE_URL=http://127.0.0.1:3002 npm run loadtest:ready
LOADTEST_BASE_URL=http://127.0.0.1:3002 npm run loadtest:public
LOADTEST_BASE_URL=http://127.0.0.1:3002 LOADTEST_ADMIN_EMAIL=admin@example.com LOADTEST_ADMIN_PASSWORD=ChangeMe123! npm run loadtest:login
LOADTEST_BASE_URL=http://127.0.0.1:3002 LOADTEST_FIRST_TEST_VERSION_ID=cmn7cyff5000ijk8zu1w73m0v npm run loadtest:submission
LOADTEST_BASE_URL=http://127.0.0.1:3002 LOADTEST_VOLUNTEER_TOKEN=replace-me npm run loadtest:volunteer
```

The included load tests are intended to establish a repeatable baseline. They are not a substitute for a controlled production-scale rehearsal before public launch.

Secrets handling:

- keep all secrets in `.env.local` for local development
- use a dedicated production env file or secret manager for deployment
- never commit:
  - Resend API keys
  - FileMaker credentials
  - internal job secrets

Log handling:

- production `docker-compose.prod.yml` config now adds Docker log rotation for `app`, `worker`, `scheduler`, `nginx`, and `postgres`
- certificate PDFs and email archives are stored in the persistent `storage_data` volume
- database data is stored in the persistent `postgres_prod_data` volume

Deployable certificate flow:

- Runtime certificate generation no longer requires Microsoft Word.
- The server now renders certificates by taking a locked background PDF and overlaying only the dynamic values.
- The background PDF and field calibration live in:
  - `assets/certificates/pedro-certificate-base.pdf`
  - `assets/certificates/pedro-certificate-layout.json`
- When the static Word template changes, rebuild those assets on a Mac with Word installed:

```bash
npm run certificate:build-template
```

- That script:
  - opens the approved Word certificate template locally
  - exports a calibrated probe PDF
  - refreshes the deployable background PDF
  - refreshes the field-position JSON used by the server
- One local prerequisite for that script is:

```bash
python3 -m pip install --user pdfminer.six
```
- This means:
  - static visual changes still originate in Word
  - deployed servers only need the exported PDF background and the layout JSON
  - Linux production hosts do not need Microsoft Word

## Notes

- Some local PEDro reference assets are intentionally not included in the repository copy that is safe to publish or share.
- These omitted files include:
  - candidate/article PDFs used as reference materials
  - workbook imports used to seed PEDro test versions
  - certificate Word templates
  - internal feedback documents and screenshots
- If you need the full local workflow, add those source assets back into the same expected paths before reseeding or testing certificate generation.
- Certificates are stored locally under `storage/certificates`.
- Email deliveries are written to `storage/emails` in MVP file-delivery mode.
- Pre-test registration profiles are stored in `candidate_profiles`.
- Post-pass rater-network applications are stored in `volunteer_applications` and linked through `volunteer_invitations`.
- The admin UI page at `/admin/volunteers` shows both data collections separately so they are not confused with each other.
