# Google Sheets sync — deployed

> **Pending redeploy (18 Dec 2026, PIN-only contact emails):**
> `Code.gs` now adds two PIN-checked POST actions — `peopleEmails`
> (People tab emails + emailed/replied marks; the public GET stays
> email-free) and `contactMark` (writes marks to a new "Contact marks"
> tab, created on first use). Paste the whole new `Code.gs` over the
> old code and deploy a new version (steps at the bottom; URL and PIN
> stay the same). Until then the hub shows no email addresses.

**Live since 12 Dec 2026.** Web app URL (also the app's built-in
default): `https://script.google.com/macros/s/AKfycbzCwuJqiIr5ROS6HlDyGW7Fwwzd0LKOqP5Z4xagPiN1svVEPWsM72vp6DUgIlE76-l-Nw/exec`

Ankit and Priya: open the app, go to sync Settings on the Jobs or
LinkedIn tab, enter the PIN once, save. Progress and job statuses then
sync through the sheet. The PIN value is not in this repo — ask Ankit.

The original setup steps are kept below for redeploying or recreating
the script.

This connects the Food Science Hub app to Ankit's Google Sheet
("Target Food Companies - Ankit (12 Dec 2026)") so Ankit and Priya see the
same LinkedIn progress and job statuses on their phones. The Sheet is the
database. The app never gets direct access to the Sheet — it talks to a
small script (Code.gs) that only reads and writes the safe fields:
name, company, title, LinkedIn URL, wave, priority, statuses, dates and
job details — plus, only on the PIN-checked `peopleEmails` POST,
contact email addresses and emailed/replied marks.

## Warning first

- **Never share the Sheet publicly** ("anyone with the link"). The People
  tab contains private contact columns that must stay private. The script
  is written so the public GET never reads or returns those columns
  (emails are returned only to a POST carrying the correct PIN), but
  that protection means nothing if the Sheet itself is public.
- Only share the Sheet itself with people who should see everything in it.
  Priya only needs the app + the PIN, not Sheet access — unless Ankit
  decides otherwise.
- Anyone who has both the web app URL and the PIN can update statuses.
  Treat the PIN like a password: share it with Priya only, not in group
  chats or screenshots.

## Deploy steps (Ankit, on a computer)

1. Open the Sheet in Google Sheets.
2. Menu: **Extensions > Apps Script**. A script editor opens.
3. Delete whatever code is in the editor, then copy the whole contents of
   `Code.gs` (in this folder) and paste it in.
4. Click the save (disk) icon. Name the project anything, e.g.
   "Food Science Hub sync".
5. Left sidebar: **Project Settings** (gear icon) > scroll to
   **Script Properties** > **Add script property**:
   - Property: `PIN`
   - Value: choose a PIN (4–8 digits or a short word only you and Priya know)
   - Click **Save script properties**.
6. Top right: **Deploy > New deployment**.
   - Click the gear next to "Select type" and choose **Web app**.
   - Description: anything, e.g. "hub sync v1".
   - **Execute as: Me**.
   - **Who has access: Anyone**.
     (This sounds scary, but it is needed so the app on your phones can
     reach the script without a Google login. The PIN is what protects
     writes, and reads only ever return the safe fields listed above.)
   - Click **Deploy**. Google will ask you to authorise — choose your
     account, and if you see "Google hasn't verified this app", click
     **Advanced > Go to (project name)** and allow. This is your own
     script, running on your own Sheet.
7. Copy the **Web app URL** it shows (ends in `/exec`).
8. On each phone (yours and Priya's), open the app sync Settings once
   and enter the **PIN** (the URL is already built into the app;
   Settings can override it). After that, progress and job statuses
   sync through the Sheet.

Quick test: paste the Web app URL into a browser. You should see JSON
starting with `{"ok":true,"people":[...]}`. If you see an error page,
check you copied the `/exec` URL, not the editor URL.

## Changing the PIN

Project Settings > Script Properties > edit the `PIN` value > Save.
No redeploy needed. Then update the PIN in the app settings on both phones.
Old PINs stop working immediately.

## Updating the code later

If `Code.gs` changes: paste the new code over the old in the editor, save,
then **Deploy > Manage deployments > pencil (edit) > Version: New version >
Deploy**. The URL stays the same, so the phones keep working. (Creating a
brand-new deployment instead would give a new URL that you'd have to paste
into both phones again.)

## What the script does

- **Read (GET):** returns people (from the Progress tab, falling back to
  name/company/title/LinkedIn URL from the People tab), jobs, and an
  `updatedAt` timestamp. Nothing else from the Sheet is ever returned.
- **Write/read (POST, PIN required):**
  - `progress` — set Ankit's or Priya's status + date for one LinkedIn URL.
  - `jobStatus` — set Ankit's or Priya's status for one job link.
  - `addJob` — add a job row (skipped if the link is already there).
  - `peopleEmails` — return every People row with name, company, title,
    LinkedIn URL, email, email quality flag (from Notes keywords) and
    Ankit/Priya emailed/replied marks. General contacts with an email
    but no LinkedIn URL are included.
  - `contactMark` — set one person's emailed/replied mark (+ date) for
    Ankit or Priya in the "Contact marks" tab (created if absent),
    keyed by LinkedIn URL or name+company.
  - Wrong or missing PIN: nothing is changed and no emails are returned.
