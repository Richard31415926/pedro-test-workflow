# PEDro Workflow Automation
## Teacher Testing Manual

Last updated: 15 May 2026

This manual is for staff who are testing the current PEDro workflow prototype for the first time.

## 1. Temporary access

The current test deployment is exposed through a temporary Cloudflare tunnel:

- Main entry: [https://lovely-seal-nominated-legislature.trycloudflare.com](https://lovely-seal-nominated-legislature.trycloudflare.com)
- Admin login: [https://lovely-seal-nominated-legislature.trycloudflare.com/admin/login](https://lovely-seal-nominated-legislature.trycloudflare.com/admin/login)
- Workflow diagram: [https://lovely-seal-nominated-legislature.trycloudflare.com/diagrams/pedro-workflow-business-flow.svg](https://lovely-seal-nominated-legislature.trycloudflare.com/diagrams/pedro-workflow-business-flow.svg)

Important:

- This is a temporary URL. If the tunnel is restarted, the address may change.
- If the URL changes, new emails and links should be generated again so they point to the new address.

## 2. Admin login

Current test admin account:

- Email: `admin@example.com`
- Password: `ChangeMe123!`

## 3. What the current prototype already supports

The current system already supports the following workflow areas:

- pre-test candidate registration
- first PEDro accuracy test in English
- first PEDro accuracy test in Portuguese
- second PEDro accuracy test in English
- second PEDro accuracy test in Portuguese
- automatic scoring
- three outcome branches:
  - `0–5 errors`
  - `6–10 errors`
  - `11+ errors`
- follow-up / justification workflow for `6–10 errors`
- second-test invitation workflow for `11+ errors`
- certificate generation for approved / passed cases
- candidate-facing email draft generation
- admin reminder emails
- post-pass volunteer / rater-network application form
- CSV export of rater applications for manual import into the ratings FileMaker database

## 4. Important current limitations

These are the main known limitations in the current test version:

- candidate-facing emails are **not** sent directly to external candidates yet
- current email routing is:
  - system uses `Resend`
  - emails are delivered to `richardyi271314@gmail.com`
  - those emails are then manually forwarded to the real candidate
- FileMaker write-back is **not** live yet
- volunteer / rater data is currently stored in PostgreSQL first
- FileMaker integration code exists, but real API connectivity and mapping are still pending

## 5. Best way to test the system

For functional testing, the fastest path is to use the admin testing page.

Open:

- [https://lovely-seal-nominated-legislature.trycloudflare.com/admin/testing](https://lovely-seal-nominated-legislature.trycloudflare.com/admin/testing)

This page lets you generate realistic test scenarios without manually completing every PEDro item.

### What the testing page provides

- fixed links for active English test versions
- fixed links for active Portuguese test versions
- quick generation of fresh scenario candidates
- direct links to:
  - attempt detail pages
  - follow-up / justification pages
  - email drafts
  - certificates

### Language options

The testing page supports:

- `English`
- `Portuguese`

## 6. Public fixed test links

These links are stable for the currently active test versions.

### English

- First test: [https://lovely-seal-nominated-legislature.trycloudflare.com/submission/version/cmn7cyff5000ijk8zu1w73m0v](https://lovely-seal-nominated-legislature.trycloudflare.com/submission/version/cmn7cyff5000ijk8zu1w73m0v)
- Second test: [https://lovely-seal-nominated-legislature.trycloudflare.com/second-test/version/cmn7cyffm002djk8z1xsl3wk0](https://lovely-seal-nominated-legislature.trycloudflare.com/second-test/version/cmn7cyffm002djk8z1xsl3wk0)

### Portuguese

- First test: [https://lovely-seal-nominated-legislature.trycloudflare.com/submission/version/cmp5qo4zu000ijkiljbgr72jr](https://lovely-seal-nominated-legislature.trycloudflare.com/submission/version/cmp5qo4zu000ijkiljbgr72jr)
- Second test: [https://lovely-seal-nominated-legislature.trycloudflare.com/second-test/version/cmp5qo509002djkil1anqxxw4](https://lovely-seal-nominated-legislature.trycloudflare.com/second-test/version/cmp5qo509002djkil1anqxxw4)

## 7. Recommended test scenarios

The following scenarios can be generated directly from the admin testing page.

### Scenario A: Direct pass (`0–5 errors`)

Use:

- `0-5 pass flow`

Expected result:

- system creates a passing attempt
- certificate is generated
- pass email draft is created
- admin can review the draft

What to check:

- attempt detail page
- certificate record
- email draft contents

### Scenario B: Follow-up required (`6–10 errors`)

Use:

- `6-10 follow-up required`

Expected result:

- system creates a follow-up request
- follow-up email draft is created
- public follow-up link is generated

What to check:

- candidate sees only the incorrect items
- each wrong item has a separate response box
- admin can later review the follow-up

### Scenario C: Follow-up already submitted

Use:

- `6-10 follow-up submitted`

Expected result:

- admin review page is ready immediately
- responses are already filled for testing purposes

What to check:

- review page opens correctly
- admin can approve or reject

### Scenario D: Second test invitation (`11+ errors`)

Use:

- `11+ second test invite`

Expected result:

- first attempt is failed
- second-test invitation draft is created
- fixed second-test link is available

What to check:

- email draft
- second-test link
- attempt status

### Scenario E: Second test passed

Use:

- `Second test passed`

Expected result:

- first attempt failed
- second attempt passed
- certificate flow and pass email flow continue from the second attempt

What to check:

- candidate history shows both attempts
- second attempt has the correct status

## 8. How to test the follow-up / justification flow

Recommended path:

1. Log in to the admin area.
2. Open the testing page.
3. Select `English` or `Portuguese`.
4. Generate `6-10 follow-up required`.
5. Open the generated public follow-up link.
6. Confirm that only incorrect items are shown.
7. Submit responses item by item.
8. Return to the admin area.
9. Open the generated follow-up review page.
10. Approve or reject the follow-up.

If approved:

- the case moves back into the pass path
- certificate generation can proceed
- a pass email draft is created

## 9. How to test the volunteer / rater application flow

The volunteer form is a separate post-pass step.

Recommended path:

1. Generate a `0-5 pass flow` scenario.
2. Open the resulting email draft.
3. Use the volunteer / rater application link from that flow.
4. Submit the form.
5. Open `Admin -> Volunteer and rater data`.
6. Confirm that the submission appears in the post-pass rater applications table.

## 10. CSV export for ratings FileMaker

The current system can export a volunteer application as CSV for manual import into the ratings FileMaker database.

Where to find it:

- `Admin -> Volunteer and rater data`
- each post-pass application has a `CSV` export button
- the detail page for a volunteer application also has a `Download CSV` button

Current export fields:

- `NameFirst`
- `NameLast`
- `Type`
- `Email`
- `Status`
- `Area`
- `Languages`
- `Amount per month`
- `Country`

Current export behavior:

- one download contains one volunteer application
- the CSV contains exactly:
  - one header row
  - one data row
- multi-value fields are quoted when needed

## 11. Current email behavior

At the moment, the email workflow works like this:

1. The system generates the correct email draft automatically.
2. The admin reviews the draft.
3. When sent, `Resend` delivers it to `richardyi271314@gmail.com`.
4. The message is then manually forwarded to the real candidate.

This is temporary and is being used because the final PEDro mailbox / sending arrangement has not yet been switched over in the live configuration.

## 12. Current FileMaker status

The prototype already includes a FileMaker integration layer in code, but live write-back is not active yet.

Current status:

- volunteer data is stored internally
- CSV export is available now
- manual import into ratings FileMaker is possible now
- direct API write-back to FileMaker is still pending

Main reasons:

- server/API reachability still needs confirmation
- final FileMaker layout names and field mapping still need confirmation
- production connection details still need to be completed

## 13. Suggested test order for staff

If this is your first time using the prototype, the recommended order is:

1. Log in to the admin area.
2. Open the workflow diagram.
3. Open the admin testing page.
4. Generate a `0-5 pass flow` scenario.
5. Generate a `6-10 follow-up required` scenario.
6. Generate a `11+ second test invite` scenario.
7. Test a Portuguese scenario.
8. Submit one volunteer form.
9. Export one CSV file from the volunteer area.

## 14. Summary

The current prototype is already suitable for workflow testing across the main PEDro business branches:

- direct pass
- justification follow-up
- second test invitation
- certificate generation
- draft email review
- post-pass volunteer form
- CSV export for manual FileMaker import

The main remaining work is:

- final PEDro mailbox configuration
- live FileMaker API integration
- production deployment hardening
