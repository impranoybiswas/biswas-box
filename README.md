# Biswas Box

Personal browser homepage and daily productivity toolkit built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Better Auth (Google OAuth)**, and **Google Sheets API v4**.

## Features

- **Home Startpage (`/`):** Multi-engine search bar (`Google`, `YouTube`, `Pinterest`, `Gemini`, `ChatGPT`) with `/` and `Ctrl+K` shortcuts, Live Clock, Gregorian Date, and West Bengal Panjika (Suryasiddhanta) Bengali date.
- **Auth-Gated Cloud Workspace (Google Sign-In):**
  - **Speed Dial** (`speed_dials` sheet tab) — add, edit, reorder, and delete cloud-synced bookmarks.
  - **Quick Scratchpad** (`scratchpads` sheet tab) — 1-second debounced auto-save to Google Sheets.
  - **Synced Preferences** (`user_preferences` sheet tab) — default search engine & pinned tools across devices.
- **Utility Tools:**
  - **Unicode ⇄ Bijoy Converter** (`/tools/unicode-bijoy`) with built-in UniJoy & Avro Phonetic typing.
  - **BDT to Words Converter** (`/tools/bdt-to-words`) with Crore/Lakh formatting and cloud-synced history (`bdt_history`).
  - **Exact Age Calculator** (`/tools/age-calculator`) for Bangladeshi govt. job circular eligibility checks.
  - **Land Area Converter** (`/tools/land-converter`) for Decimal, Katha, Bigha, Acre, Ojutangsho, Gonda, sq. ft., and sq. m.
  - **Bangla Text Tools & Counter** (`/tools/bangla-text-tools`) for word stats, space/line cleanup, and digit/Dari conversion.
  - **QR & Barcode Generator** (`/tools/qr-barcode-generator`) with PNG & SVG export.

---

## Setup Instructions (Google OAuth + Google Sheets DB)

### 1. Install dependencies & configure `.env.local`

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Generate a random `BETTER_AUTH_SECRET` (at least 32 characters) and set `BETTER_AUTH_URL=http://localhost:3000` for local development.

### 2. Create Google OAuth Credentials (Sign in with Google)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Configure the **OAuth consent screen** (External/Internal) and add scopes `openid`, `email`, and `profile`.
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID** (Web application).
4. Add Authorized JavaScript origins: `http://localhost:3000` (and your production domain).
5. Add Authorized redirect URI: `http://localhost:3000/api/auth/callback/google` (and `https://your-domain.com/api/auth/callback/google`).
6. Copy the Client ID and Client Secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local`.

### 3. Create Google Service Account & Spreadsheet Database

1. In Google Cloud Console, enable the **Google Sheets API**.
2. Go to **IAM & Admin → Service Accounts → Create Service Account**.
3. Create a JSON key for the service account and download it.
4. Copy `client_email` into `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `private_key` into `GOOGLE_PRIVATE_KEY` (keep `\n` escaped inside quotes).
5. Create a new blank Google Spreadsheet and copy its ID from the URL (`https://docs.google.com/spreadsheets/d/<GOOGLE_SHEET_ID>/edit`) into `GOOGLE_SHEET_ID`.
6. **Share the Google Sheet** with `GOOGLE_SERVICE_ACCOUNT_EMAIL` giving it **Editor** access.

On the first authenticated request, `src/lib/googleSheets.ts` automatically creates and verifies all required tabs (`users`, `sessions`, `accounts`, `verifications`, `speed_dials`, `scratchpads`, `user_preferences`, `bdt_history`) and row headers.

### 4. Run Locally

```bash
npm run dev
```
