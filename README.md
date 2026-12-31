# ArchLens

Explore a software repository as an interactive dependency map. Start with the built-in CommerceHub demo or create an account to analyze your own code.

## Run on Windows

Use Python 3.12, Node 22.12+ or 24, npm and Git. In PowerShell run the following commands. The API serves the built frontend on the same origin.

```powershell
git clone https://github.com/Manu054/ArchLens.git
cd ArchLens/frontend
npm ci
npm run build
cd ../backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
$env:DEV_MAIL="1"
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

Visit [ArchLens](http://localhost:8000) or [open the demo](http://localhost:8000/#demo/explorer). Leave the terminal running. The local database persists between launches. Later, run only the last command from the backend directory. Rebuild the frontend after changing its source.

## Run on macOS or Linux

From a checkout of this repository run

```sh
cd frontend
npm ci
npm run build
cd ../backend
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m alembic upgrade head
DEV_MAIL=1 python -m uvicorn main:app --port 8000
```

For development, run `npm run dev` from frontend in another terminal. The Vite server forwards /api to port 8000. Use the Vite origin for APP_URL if testing email links there.

## Configuration

Set environment variables in your shell before starting the server. See [backend/.env.example](backend/.env.example) for names. This file is a reference and is not automatically loaded.

- The default database is local SQLite. For PostgreSQL, create a database and export `DATABASE_URL=postgresql+psycopg://user:password@localhost/archlens` before both Alembic and Uvicorn.
- DEV_MAIL=1 prints verification and reset URLs to the local server console when SMTP is absent. Never enable this on shared servers. For delivery, configure SMTP_HOST, SMTP_FROM, SMTP_USER and SMTP_PASSWORD for SMTP over TLS on port 465. Links expire in 30 minutes.
- Optional GitHub OAuth uses GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET. Set the OAuth app callback to `http://localhost:8000/api/oauth/callback` for local testing. The verified primary email identifies the user. For OAuth-only accounts, use password reset to create a local password before changing it or deleting the account.
- Public repository analysis works independently of OAuth. Private imports are outside phase one.
- For HTTPS deployments use SECURE_COOKIE=1 and set APP_URL to the public HTTPS origin. Never commit credentials or a database.

## Try it

1. Sign up, finish onboarding, and choose **New analysis**. Paste a public GitHub URL, fetch branches and select a branch. Alternatively upload a ZIP containing two files. Put `import helper` into main.py and `def greet(): return "Hello"` into helper.py.
2. Open the explorer. An arrow from main.py to helper.py represents an import. Select helper.py and choose Change Impact to see main.py as a potential dependent.
3. Review unresolved imports and coverage, open the source inspector, or export the map as PNG. Use Documentation to edit and download a generated Markdown summary or print to PDF.
4. Open Code Quality to review internal imports and dependents. Filter by circular imports and select any file to inspect its source.
5. Analyze a second branch or updated ZIP. Open Version Comparison and select two completed snapshots. Paths are matched exactly, so keep the same root directory layout in both ZIPs. Use Table to find added, removed and modified files, then select one to see the code diff.
6. Select CommerceHub for the sample assistant and guided examples. The sample data is defined in [demo.ts](frontend/src/demo.ts) and never enters your analysis history.

## Tests and API

Run `python -m pytest -q` from backend with its virtual environment active. Run `npm run build` from frontend for TypeScript checking and production bundling. After migrations, `python -m alembic check` verifies model alignment.

[Interactive API reference](http://localhost:8000/docs) and [OpenAPI schema](http://localhost:8000/openapi.json) are available locally. Non-GET requests require the HTTP header `X-ArchLens: 1`. Authentication uses an HttpOnly session cookie.

| API | Purpose |
| --- | --- |
| POST /api/register, /api/login, /api/logout | Account and session lifecycle |
| GET, PATCH, DELETE /api/me | Profile and preferences |
| POST /api/mail/{purpose}, /api/confirm/{purpose} | Verification and reset |
| GET /api/github?url=… | Public metadata and first 100 branches |
| POST /api/repos | Multipart form with name and file, or URL and branch. Returns a run ID |
| GET /api/runs, /api/runs/{id} | Poll status and read results |
| GET /api/runs/{id}/map | Dashboard preview of up to six files and their internal links |
| GET /api/runs/{id}/quality | Per-file coupling, cycle membership and Python decision counts |
| POST /api/cancel/{id} | Request cancellation at a processing boundary |
| POST, DELETE /api/repos/{id} | Reanalyze or delete a repository and its runs |

See [Integration status](STATUS.md) for the limits of the current prototype.
