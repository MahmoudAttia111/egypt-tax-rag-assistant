# Running Taxora AI on a New Device

This guide takes a fresh computer from `git clone` / `git pull` to a running backend, web app and mobile app.
Commands are shown for **Windows PowerShell**, with the macOS/Linux equivalent where it differs.

There are two ways to run the project:

- **Option A: local development** (recommended while building). Backend, web and mobile run directly on your machine.
- **Option B: Docker Compose** (production-like). Backend + PostgreSQL + web in containers. The mobile app still runs with Expo.

---

## 1. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | getting the code |
| Python | 3.11 – 3.13 | backend (Option A) |
| Node.js | 22 LTS (includes npm) | web and mobile |
| Docker Desktop | recent | Option B only |
| Expo Go app on your phone | supporting **Expo SDK 52** | mobile (or a development build, see §5) |

You also need a **Groq API key** (https://console.groq.com). It powers answer generation, voice transcription
and reading images. Without it the app runs, but asking questions returns a "not configured" error.

> **Windows note:** if PowerShell says `npx.ps1 cannot be loaded ... not digitally signed`, use `npx.cmd`
> and `npm.cmd` instead of `npx` and `npm`. Every command below works the same with them.

---

## 2. Get the code

First time:

```powershell
git clone https://github.com/MahmoudAttia111/egypt-tax-rag-assistant.git
cd egypt-tax-rag-assistant
```

Already cloned? Update it:

```powershell
cd egypt-tax-rag-assistant
git fetch origin
git checkout feature/multimodal-input-and-fixes   # the branch with these changes (or main, once merged)
git pull
```

The repository already contains the law data (`data/articles.json`) and the precomputed embeddings
(`data/embeddings.npy`), so there's no need to re-run ingestion.

---

## 3. Configure environment files

These files hold secrets and are **not** committed. Create them on every device.

```powershell
Copy-Item .env.example .env
Copy-Item web\.env.example web\.env
Copy-Item mobile\.env.example mobile\.env
```

macOS/Linux: `cp .env.example .env && cp web/.env.example web/.env && cp mobile/.env.example mobile/.env`

Then edit **`.env`** (repo root):

- `LLM_API_KEY=` → your Groq key.
- `JWT_SECRET_KEY` and `JWT_REFRESH_SECRET_KEY` → two different long random strings. Generate each with:
  `python -c "import secrets; print(secrets.token_urlsafe(48))"`
- Optional: `ADMIN_EMAIL` / `ADMIN_PASSWORD` creates an admin account at startup (needed for the Admin panel).
- Optional: `SMTP_*` settings so "Forgot password" emails a reset link. Without SMTP, the reset token is shown
  on screen in development only.

**`web/.env`**: keep `VITE_API_BASE_URL=http://localhost:8000` when the browser runs on the same machine.

**`mobile/.env`**: the phone cannot reach `localhost`, so use this computer's Wi-Fi IP address:

```
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.50:8000
```

Find your IP with `ipconfig` (Windows; the "Wireless LAN adapter Wi-Fi → IPv4 Address") or
`ipconfig getifaddr en0` (macOS). For the Android emulator use `http://10.0.2.2:8000`.

---

## 4. Option A: run locally

Open three terminals, one each for the backend, web and mobile.

### 4.1 Backend API (terminal 1)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1                     # macOS/Linux: source .venv/bin/activate
python -m pip install --upgrade pip
pip install torch --index-url https://download.pytorch.org/whl/cpu   # small CPU-only build
pip install -r backend/requirements.txt

cd backend
alembic upgrade head                             # creates/updates data/taxora.db
cd ..

uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- Check it: http://localhost:8000/health should show `"articles_loaded": 27` and `"llm_configured": true`.
- API docs: http://localhost:8000/docs
- **The first question takes a few minutes**, because the `BAAI/bge-m3` embedding model (~2 GB) downloads once
  and is then cached. Later questions are fast.
- If PowerShell refuses `Activate.ps1`, skip activation and call the venv directly:
  `.\.venv\Scripts\python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000`.

### 4.2 Web app (terminal 2)

```powershell
cd web
npm install
npm run dev
```

Open http://localhost:5173, create an account with **Sign Up**, and start asking. The assistant accepts typed questions,
voice (microphone button) and images (image button, or paste an image). Voice recording needs `localhost` or HTTPS.

### 4.3 Mobile app (terminal 3)

```powershell
cd mobile
npm install
npx expo start --lan
```

Scan the QR code with **Expo Go** (Android) or the **Camera app** (iPhone). The phone must be on the **same Wi-Fi**
as the computer.

If the QR code shows the wrong IP address (for example a VPN or virtual adapter), force the Wi-Fi address:

```powershell
$env:REACT_NATIVE_PACKAGER_HOSTNAME = '192.168.1.50'; npx expo start --lan
```

macOS/Linux: `REACT_NATIVE_PACKAGER_HOSTNAME=192.168.1.50 npx expo start --lan`

---

## 5. Mobile: Expo Go vs. a development build

The app targets **Expo SDK 52**. The Expo Go app in the stores supports only the newest SDK, so if Expo Go says the
project is incompatible, make a **development build** instead (it also needs to be rebuilt whenever
camera/microphone permissions in `app.json` change):

```powershell
npm install -g eas-cli
eas login
cd mobile
eas build --profile development --platform android    # or: --platform ios
```

Install the build on the phone, then run `npx expo start --dev-client --lan` and scan the QR code.
Production store builds use `eas build --profile production` (see `mobile/eas.json`).

---

## 6. Option B: Docker Compose

```powershell
Copy-Item .env.example .env     # then set LLM_API_KEY, JWT secrets and POSTGRES_PASSWORD
docker compose up --build -d
```

- Web: http://localhost:3000 · API: http://localhost:8000 (PostgreSQL runs inside Compose).
- The backend runs database migrations automatically on start.
- The embedding model downloads on the first question and is kept in the `model_cache` volume.
- If the web app is served from another address, set `VITE_API_BASE_URL` and `CORS_ORIGINS` in `.env` and rebuild.
- Stop everything: `docker compose down` (add `-v` to also delete the database and model cache).

The mobile app is not containerized; run it as in §4.3 with `EXPO_PUBLIC_API_BASE_URL` pointing at port 8000.

---

## 7. Run the tests

```powershell
# Backend (from the repo root, venv active). Uses the stored embeddings, no model download.
python -m pytest backend/tests -q

# Web
cd web; npm test; npm run build; cd ..

# Mobile
cd mobile; npm run typecheck; npm test; cd ..
```

---

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| Asking returns "LLM_API_KEY is not configured" | Put your Groq key in the root `.env` and restart the backend. |
| First question hangs for minutes | Normal once: the embedding model is downloading. Watch the backend terminal. |
| Phone shows "Network Error" | `mobile/.env` must use the computer's Wi-Fi IP, not `localhost`; restart Expo after editing it. Allow Python/port 8000 through Windows Firewall for **Private** networks. |
| `npx.ps1 cannot be loaded` | Use `npx.cmd` / `npm.cmd`. |
| `alembic upgrade head` says a table already exists | The database was created before migrations ran. In development, delete `data/taxora.db` and run it again. |
| Voice button missing on web | The browser doesn't support recording, or the page isn't on `localhost`/HTTPS. |
| Voice/image return 502 | The Groq account doesn't offer the configured model. Set `LLM_TRANSCRIBE_MODEL` / `LLM_VISION_MODEL` in `.env`. |
