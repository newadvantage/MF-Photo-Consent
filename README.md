# Outreach dashboard for the client sheet

Turns *Photography - MF Landscape & Design / Luxury Pools By MF* into the outreach dashboard: who's been invited, who hasn't replied, who needs a reminder — and buttons that send them.

Nothing new to maintain. The script adds columns to the sheet you already keep and leaves `NAME`, `ADDRESS`, `READY`, `TYPE`, `TWILIGHT` and `DRONE` exactly as they are.

## Setup — once, about two minutes

1. Open the sheet → **Extensions → Apps Script**.
2. Delete whatever's in `Code.gs`, paste in [`Code.gs`](./Code.gs) from this folder, and click **Save**.
3. In the toolbar's function dropdown pick **`setupDashboard`**, then click **Run**.
4. Google asks for authorization the first time — **Review permissions** → pick your account → **Advanced** → **Go to (project name)** → **Allow**. It's asking because the script sends mail as you and edits the sheet.
5. Go back to the sheet and reload the tab. An **MF Photo** menu appears next to Help.

That's it. The script added the tracking columns, a **Dashboard** tab, and colour-coding.

## Day-to-day

**Fill in `EMAIL`.** Nothing sends without it — the source sheet has no email addresses, so this is the one bit of data entry. `GREETING` is the first name (`Jane`); leave it blank and the email greets by the `NAME` column instead.

**Set `SESSION DATE` / `SESSION TIME`** if you're proposing a slot. Both flow into the client's form link, and a time of 15:00 or later shows them the twilight note. Leave them blank and the client picks a time themselves.

**Send.** Select any cell in the rows you want → **MF Photo → Send invite to selected rows**. You get a confirmation listing exactly who's about to be emailed, and anyone missing an email address is named and skipped rather than silently dropped.

**Chase.** The `ACTION` column tells you where everyone stands:

| ACTION | Meaning |
| --- | --- |
| `Add email` | No email address on the row |
| `Ready to invite` | Ready to go, not yet contacted |
| `Waiting` | Invited recently, still inside the reminder window |
| `Needs reminder` | 5+ days since last contact, no reply — **red** |
| `No reply` | Two reminders sent already, still nothing back — stop chasing |
| `Done` | Confirmed, declined, or shot |

**MF Photo → Send reminders to everyone due** sends to every red row in one go, with the same confirmation step.

**Close the loop.** When a signed form lands in `thenewadvantage@gmail.com`, set that row's `STATUS` to `Confirmed`. `Declined` and `Shoot completed` end the chasing too.

## Adding real buttons to the sheet

The menu works everywhere including mobile. If you want a clickable button on the sheet itself:

1. **Insert → Drawing**, draw a rounded rectangle, label it *Send reminders*, **Save and Close**.
2. Click the drawing → three-dot menu → **Assign script**.
3. Type `sendAllDueReminders` and click OK.

The same works for `sendInvitesToSelected` and `refreshDashboard`.

## What each menu item does

| Item | What happens |
| --- | --- |
| Send invite to selected rows | Emails the invitation, stamps `INVITE SENT`, sets `STATUS` |
| Send reminder to selected rows | Emails a softer follow-up, stamps `REMINDER SENT`, bumps `REMINDERS` |
| Send reminders to everyone due | Same, for every row flagged `Needs reminder` |
| Preview email for selected row | Shows the exact text without sending anything |
| Refresh dashboard | Recalculates the Dashboard tab |
| Set up / repair columns | Re-runs setup; safe any time, it only fills in what's missing |

## Settings

At the top of `Code.gs`:

| Setting | Default | What it does |
| --- | --- | --- |
| `formUrl` | `https://newadvantage.github.io/MF-Photo-Consent/` | Where the consent form is hosted — must match your deploy |
| `bcc` | `thenewadvantage@gmail.com` | BCC'd on every invite and reminder, so you keep a record |
| `contactEmail` | `marketing@mflandscapedesign.com` | Reply-to on outgoing mail |
| `senderName` | `Matt` | Signs the emails |
| `reminderAfterDays` | `5` | Days of silence before a row flags `Needs reminder` |
| `maxReminders` | `2` | After this many, the row flags `No reply` instead |

## Worth knowing

- **Mail sends as you.** It goes out from your Gmail, using your normal daily send quota (2,000/day on Workspace, 500 on a free account) — nowhere near a constraint for 21 clients.
- **Nothing sends without a confirmation.** Every send names the recipients first and can be cancelled.
- **Double-sends are hard.** Reminders skip anyone already confirmed, declined, shot, or inside the reminder window, and the row stamps update immediately after each send.
- **`FORM LINK` and `ACTION` are formulas.** Don't type over them; everything else is yours to edit.
- **New clients**: paste them under the last row, then run **Set up / repair columns** to extend the formulas down.
