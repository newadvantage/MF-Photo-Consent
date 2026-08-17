# MF Photo & Video Consent Form

A single-file, mobile-first consent form and session scheduler for **MF Landscape & Design** and **Luxury Pools by MF**. Send clients a link by email or text; they read what to expect, confirm their session time, grant permission (property access + media usage + IP release), sign electronically, and add the appointment to their own calendar.

Everything lives in [`index.html`](./index.html) — no build step, no dependencies. Host it anywhere and share the link.

## What the client sees

1. **A personal invitation** — greeting and property address (prefilled from the link you send).
2. **What to expect** — the MF crew visits beforehand for regular maintenance; the shoot takes 1–2 hours; photos/video and possibly drone footage; the photographer and/or MF rep needs nothing but access and won't disturb them.
3. **Prep checklist** — put away personal belongings, remove grill covers and umbrellas, unlock gates, pets indoors, etc.
4. **Twilight note** — explains why some sessions are scheduled for late afternoon/evening (landscape and pool lighting). If their appointment time is 3 pm or later, a highlighted note tells them their session was timed for it.
5. **Permissions & release** — four plain-English consent statements: property access, photo/video/drone capture, promotional use (website, Google Business Profile, social, flyers, ads), and media **ownership & IP release** (media belongs to MF, no approval rights, no compensation, written revocation for future use only). Plus a privacy promise: name and address are never published.
6. **Sign** — contact details, notes field (gate codes, pets, areas to skip), owner/authorization + e-signature checkboxes, and a typed signature with a live script preview.
7. **Confirmation** — a success screen with **Add to calendar** buttons: an `.ics` download (Apple/Outlook) and a Google Calendar link. The invite blocks 2 hours and includes a day-before reminder with the prep list. They can also print/save a copy.

## 1. Customize before sending

Open `index.html` and edit the `CONFIG` block at the top of the `<script>` section:

| Key | What it is |
| --- | --- |
| `email` | Where signed client forms are sent — set to `thenewadvantage@gmail.com`. |
| `contactEmail` | Public contact shown in the footer and calendar invite — set to `marketing@mflandscapedesign.com`. |
| `bcc` | Blind-copied on emails the form generates (skipped when it matches the To address) — set to `thenewadvantage@gmail.com`. |
| `phone` | Business phone shown in the footer and calendar invite — set to `(508) 404-4819`. |
| `formEndpoint` | Optional form-collection endpoint (see below). Leave `""` for the email fallback. |
| `sessionMinutes` | Calendar hold length (default 120 = 2 hours). |
| `twilightStartHour` | Sessions starting at/after this hour (24h, default `15`) show the twilight note. |

## 2. Choose how you receive signed forms

**Option A — form endpoint (recommended).** Create a free form at [formspree.io](https://formspree.io) (or Basin/Getform), copy the endpoint URL (looks like `https://formspree.io/f/abcdwxyz`), and paste it into `CONFIG.formEndpoint`. Every signed form arrives in your inbox as a tidy record with a timestamp — a durable paper trail with no action needed from the client. If the endpoint is ever unreachable, the form automatically falls back to Option B.

**Option B — email fallback (default, zero setup).** After signing, the client taps "Email my signed form," which opens their mail app with the complete signed summary addressed to `CONFIG.email`; they press send. There's also a copy-to-clipboard fallback if no mail app opens.

## 3. Host it

Any static host works — the whole product is one HTML file:

- **GitHub Pages** (this repo): Settings → Pages → deploy from the `main` branch → the form lives at `https://newadvantage.github.io/MF-Photo-Consent/`.
- **Netlify Drop**: drag this folder onto [app.netlify.com/drop](https://app.netlify.com/drop) → instant URL.
- **Your existing website**: upload as e.g. `yoursite.com/photo-consent/index.html`.

For texting, shorten the URL (Bitly or similar) so the SMS stays tidy.

## 4. Send it

**Email template**

> **Subject:** May we photograph your project?
>
> Hi {First name},
>
> Your {project} came out beautifully, and we'd love to feature it in our portfolio and advertising. We're proposing a photo session on **{date} at {time}** — the whole visit takes about 1–2 hours and you won't need to do a thing besides a quick tidy-up and unlocked gates.
>
> Everything to know, plus the consent form, is here (about 2 minutes):
> {link}
>
> Once you confirm, you can add the appointment straight to your calendar. Questions? Just reply.
>
> — {Your name}, MF Landscape & Design · Luxury Pools by MF

**SMS template**

> Hi {First name}, it's {Your name} from MF Landscape & Design. Your {project} came out beautifully — we'd love to photograph it for our portfolio. Details + 2-min consent form: {link}

## 5. Prefilled links from your project tracker

The form reads URL parameters, so each client can get a personalized link — name, address, and proposed time already filled in:

| Param | Example | Fills |
| --- | --- | --- |
| `name` | `Jane%20Smith` | Greeting + full-name field |
| `address` | `42%20Beachside%20Ave%2C%20Westport` | Address pill + address field |
| `date` | `2026-08-20` (YYYY-MM-DD) | Session date |
| `time` | `18:30` (24-hour HH:MM) | Session time (also triggers the twilight note when ≥ 3 pm) |
| `project` | `luxury%20pool%20%26%20spa` | "Your ___ came out beautifully" phrasing |
| `ref` | `JOB-1042` | Hidden job reference, included in the signed record |

Example:

```
https://yoursite.com/photo-consent/?name=Jane%20Smith&address=42%20Beachside%20Ave%2C%20Westport&date=2026-08-20&time=18:30&project=luxury%20pool%20%26%20spa&ref=JOB-1042
```

To mass-generate links from the Google Sheet that tracks your locations/addresses/completion status, add a formula column (adjust `A2`/`B2`/`C2`/`D2`/`E2` to your columns for name, address, date, time, and job ref):

```
="https://yoursite.com/photo-consent/?name="&ENCODEURL(A2)&"&address="&ENCODEURL(B2)&"&date="&TEXT(C2,"yyyy-mm-dd")&"&time="&TEXT(D2,"HH:mm")&"&ref="&ENCODEURL(E2)
```

Filter the sheet to completed properties, drag the formula down, and you have a ready-to-send personalized link per client.

## 6. Track invites & responses

The companion workbook `MF-Photo-Outreach-Tracker.xlsx` (upload to Google Drive, open as Google Sheets, share with the team as Editors) holds the client list and does the busywork. Paste clients in from the client sheet, and each row auto-generates the personalized form link, a one-click **Gmail draft** — personalized email, form link, and BCC to `thenewadvantage@gmail.com` already set — and the SMS text to copy. Log Invite Sent / Sent Via / Status per row (Not sent → Invite sent — awaiting reply → Confirmed / Declined / Shoot completed) and filter the Status column to see who needs a nudge. Signed forms arrive at `thenewadvantage@gmail.com`.

## A note on the legal language

The permissions and release text is a solid, plain-English starting point (property access, media capture, promotional use, IP ownership, liability release, e-signature consent, revocation terms) — but it's a template, not legal advice. Have your attorney give it a quick read before wide use, especially for drone rules and release wording in your state. Keep the signed records (form-endpoint emails or printed copies) on file.
