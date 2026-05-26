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
npm run dev
```

6. Open [http://localhost:3000/admin/login](http://localhost:3000/admin/login)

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
```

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
