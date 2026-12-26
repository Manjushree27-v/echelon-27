# ECHELON'36 — Website

Official site for **ECHELON'36**, a national level 36-hour hardware hackathon by Dr. Ambedkar Institute of Technology × IEEE SB, Bengaluru. Dates: 15–17 March 2027.

## Pages

| File | What it is |
|---|---|
| `index.html` | Home page: hero, about, 7 domains, timeline, prizes, sponsors, FAQ, contact |
| `guidelines.html` | How it works: eligibility, teams, Phase 1, Phase 2, rule book |
| `updates.html` | Notice board. The nav "Updates" link gets a red dot when a new update is posted |
| `sponsors.html` | Sponsors and partners page |
| `register.html` | Built-in registration form (kept as a backup; Phase 1 registration is through Unstop) |
| `payment.html` | Phase II fee page for shortlisted teams (UPI QR + UTR submit) |
| `admin.html` | Organizer login: shortlist teams, verify fees, send check-in QR pass, post updates |

All HTML files must stay in the same folder. Links between them are relative.

## Tech stack

- Plain HTML5, one `styles.css`, one `main.js`. No framework.
- **Three.js** r170 for the 3D city, bundling with **esbuild** into `vendor/city.bundle.js`.
- **Vercel serverless functions** in `api/` (CommonJS).
- **Neon** (serverless Postgres) for data.
- **Resend** for confirmation email (`api/_lib/email.js`, plain `fetch`).
- **qrcode** package for the UPI QR and the check-in QR.

## 3D city and scroll shots (`src/city.js`)

The camera is tied to the page sections. One shot per section:

| Section | Camera shot |
|---|---|
| Hero | Top view of the city from a high rooftop |
| About | Front row street view |
| Domains | Low road view chasing the hero car |
| Timeline | Side race shot; rival cars drop out during Phase II |
| Prizes | Finish line gate |
| Sponsors | Top view of the city |
| FAQ | Camera shifts to another tower |
| Contact / end | Car standing at the city entry gate |

Other details:
- Detailed race car with rear light bar, spoiler, rims and glowing underlight. Four rival cars race in other lanes.
- Clicking a domain: the car stops, the door opens, a character steps out, throws a glowing domain card toward the camera, and a domain hologram plays (7 actions).
- City is not blurred by scroll. Hero text and particles stay sharp until the end of the hero.
- Cursor hides smoothly when it leaves the window and returns on enter.
- Fallback SVG skyline when WebGL is blocked or reduced motion is on.

## Local run

```bash
npm install
npm start          # python3 -m http.server 3000
npm run build      # rebuild vendor/city.bundle.js after editing src/city.js
```

The `api/` folder does not run on the plain static server. Use Vercel for that.

## Environment variables (Vercel)

Set these in **Vercel → Project → Settings → Environment Variables**. Never put them in the code.

| Name | What it is |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string (pooled) |
| `ADMIN_EMAIL` | Organizer login email |
| `ADMIN_PASSWORD` | Organizer login password |
| `ADMIN_SESSION_SECRET` | Long random string that signs the session cookie |
| `UPI_ID` | College UPI ID that receives the Phase II fee |
| `UPI_PAYEE_NAME` | Name shown in the UPI app (default `ECHELON'36`) |
| `PHASE2_FEE` | Phase II team fee in rupees (default `1000`) |
| `BANK_ACCOUNT_NAME` | Bank account holder name |
| `BANK_ACCOUNT_NUMBER` | Bank account number |
| `BANK_IFSC` | Bank IFSC |
| `BANK_NAME` | Bank name |
| `RESEND_API_KEY` | Resend API key for confirmation email |
| `MAIL_FROM` | Verified sender, e.g. `ECHELON'36 <echelon@yourdomain>` |
| `MAIL_REPLY_TO` | Optional reply-to email |
| `SITE_URL` | Optional public site URL |

### Generate a strong admin password (recommended)

```bash
openssl rand -base64 24
```

Copy the result into `ADMIN_PASSWORD` in Vercel. Do the same for `ADMIN_SESSION_SECRET` (a different random string). After you change an env var, redeploy. Then sign in at `/admin.html`.

## Backend API

| Endpoint | Method | Auth | What it does |
|---|---|---|---|
| `/api/updates` | GET | public | List updates |
| `/api/pay/start` | POST | public | Find a shortlisted team by id or leader email; return fee, UPI QR, bank details |
| `/api/pay/submit` | POST | public | Save the UTR / transaction reference |
| `/api/register` | POST | public | Save a team registration (backup form) |
| `/api/admin/login` | POST / DELETE | public | Sign in / sign out (sets signed cookie) |
| `/api/admin/teams` | GET | admin | List teams with payment and pass fields |
| `/api/admin/update` | POST | admin | Change team status: pending / shortlisted / rejected |
| `/api/admin/verify` | POST | admin | Mark fee verified, create check-in code + QR, email the pass |
| `/api/admin/updates` | GET / POST | admin | List / publish an update |

Tables are created on the first request: `teams` and `updates`. Missing payment columns are added with `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.

## Payment and check-in flow

1. Organizer marks a team **shortlisted** in `admin.html`.
2. Team opens `payment.html`, enters team ID or leader email. The page shows the fee, UPI QR (generated from `UPI_ID` + `PHASE2_FEE`) and bank details.
3. Team pays directly into the college account, then submits the UTR number.
4. Organizer checks the bank statement. Clicks **Verify & send pass**.
5. `api/admin/verify` marks the fee paid, generates a unique check-in code and QR, and emails it to the team leader from the official sender.
6. The team shows the QR at the offline check-in desk.

Direct UPI means zero gateway fee, so the full amount reaches the college account. The only human step is checking the bank statement once.

## Deploy on Vercel (step by step)

You can deploy the front end first and add the backend later. Both live in the same repo.

1. Push this folder to GitHub.
2. In Vercel: **Add New → Project → Import** the repo.
3. Framework preset: **Other**. Build command: leave empty. Output directory: leave empty (repo root). Deploy.
4. Create a free Neon project, copy the pooled connection string, and set `DATABASE_URL`.
5. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`.
6. Set the payment and email variables from the table above.
7. Redeploy (Vercel → Deployments → Redeploy) so the env vars reach the functions.
8. Open `/admin.html`, sign in, and test.

### Replacing files in the current deployed project

Copy the files below over the old ones and commit:

```
index.html            (updated: ECHELON'36, newer nav, 7 domains, new FAQ)
sponsors.html         (updated: ECHELON'36, nav)
register.html         (updated: ECHELON'36, nav)
styles.css            (updated: new sections, nav dot, full-screen domains)
main.js               (updated: 7 domains, updates dot, prompt cursor hide)
src/city.js           (updated: racing city, shots, card throw)
vendor/city.bundle.js (rebuilt from src/city.js)
guidelines.html       (new)
updates.html          (new)
payment.html          (new)
admin.html            (updated: organizer desk, fees, passes, updates)
assets/domains/robotics.jpg, energy.jpg  (new domain images)
api/_lib/db.js        (updated: payment + updates tables)
api/_lib/auth.js      (same)
api/_lib/config.js    (new)
api/_lib/email.js     (new)
api/_lib/qr.js        (new)
api/pay/start.js      (new)
api/pay/submit.js     (new)
api/updates.js        (new)
api/admin/login.js    (same)
api/admin/teams.js    (updated: payment fields)
api/admin/update.js   (same)
api/admin/verify.js   (new)
api/admin/updates.js  (new)
package.json / package-lock.json  (qrcode added)
```

Optional file to add for the rule book button: `rulebook.pdf` (or edit the link in `guidelines.html` and `index.html` to a Google Drive link).

Phase 1 registration is through Unstop. Replace every `href="register.html"` with the Unstop link, or send the link so it can be updated.

## Palette (fixed)

| Name | Hex |
|---|---|
| Black | `#050608` |
| Midnight | `#0A1A2F` |
| Tech blue | `#0F4C75` |
| Cyan | `#00C8FF` |
| Neon blue | `#4DD8FF` |
| Silver | `#D9DDE3` |
| Gold | `#C9A24A` |
| White | `#FFFFFF` |

Red is used only for the new-update dot, as requested.

## Contact

- Email: echelon@drait.edu.in
- Dr. Ambedkar Institute of Technology × IEEE Student Branch, Bengaluru

© 2027 ECHELON'36. All rights reserved.
