# PEDro Local User Manual

## Overview

This manual explains how to run and use the PEDro Test Workflow system on a local machine using the packaged local demo stack. The local demo uses Docker and opens the system through `http://localhost:3000`.

## What you need

Install the following before starting:

- Docker Desktop for macOS

After installing Docker Desktop:

1. Open Docker Desktop.
2. Wait until Docker shows that it is running.

## Project contents

The repository includes:

- the PEDro web application
- PostgreSQL
- the background worker
- the reminder scheduler
- Nginx for the local entry point

## Start the local system

### Option 1: Finder

Double-click:

- `Run PEDro Local Demo.command`

If macOS shows a security warning:

1. Right-click the file.
2. Choose `Open`.
3. Confirm the action.

### Option 2: Terminal

Open Terminal and run:

```bash
cd ~/Downloads/pedro-test-workflow-main
./Run\ PEDro\ Local\ Demo.command
```

If the extracted folder has a different name, replace `pedro-test-workflow-main` with the actual folder name.

## What the startup script does

The startup script:

1. Starts Docker services.
2. Builds the local containers if needed.
3. Runs database migrations.
4. Seeds the initial data.
5. Starts the web app, worker, scheduler, and reverse proxy.

The first run can take several minutes.

## Local addresses

Main system entry:

- `http://localhost:3000`

Admin login page:

- `http://localhost:3000/admin/login`

## Default admin login

- Email: `admin@example.com`
- Password: `ChangeMe123!`

## Main workflow areas

After login, the admin interface provides:

- Dashboard
- Candidates
- Test links
- Email status
- Certificates
- Raters
- Admin console
- Test versions
- Email templates
- Settings
- Testing
- Audit logs

## Candidate testing links

The system includes fixed first-test links in English and Portuguese. These can be copied from the admin interface and used to start candidate testing.

## Email behavior

The system generates candidate-facing emails, admin reminders, and workflow follow-up messages. In local testing, email behavior depends on the current environment configuration.

## Stop the local system

### Option 1: Finder

Double-click:

- `Stop PEDro Local Demo.command`

### Option 2: Terminal

```bash
cd ~/Downloads/pedro-test-workflow-main
./Stop\ PEDro\ Local\ Demo.command
```

## Manual development mode

The project also supports manual development mode through `npm run dev -- --port 3002`. This mode is intended for development and debugging. For ordinary local testing, use the packaged local stack on `http://localhost:3000`.
