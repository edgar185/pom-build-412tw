# Deploying pom-build-412tw to Azure — Architecture & Step-by-Step Guide

This guide takes the app from your GitHub repo (`edgar185/pom-build-412tw`) to a
running deployment on Azure, using the Azure Portal with CLI equivalents where
they save time. Costs are kept near zero using free tiers.

> **DoD caveat up front:** this walkthrough targets commercial Azure with
> notional data, as a learning/portfolio deployment. Anything touching real
> POM data would live in Azure Government at IL4/IL5, provisioned through
> Cloud One / Platform One with a CAC-integrated identity provider — the
> architecture below maps 1:1, but the environment and ATO process differ.

---

## 1. Target architecture

```
                        ┌──────────────────────────────────────────┐
                        │              Resource Group               │
                        │            rg-pom-build-412tw             │
                        │                                          │
  Browser ──────────►   │  ┌────────────────────────────────────┐  │
                        │  │  Azure Static Web Apps (Free)      │  │
                        │  │  React frontend (Vite build)       │  │
                        │  │  CI/CD: GitHub Actions from repo   │  │
                        │  └──────────────┬─────────────────────┘  │
                        │                 │ HTTPS /api calls       │
                        │                 ▼                        │
                        │  ┌────────────────────────────────────┐  │
                        │  │  Azure App Service (Linux, B1/F1)  │  │
                        │  │  FastAPI via uvicorn               │  │
                        │  │  pom_models.py = rule enforcement  │  │
                        │  └───────┬──────────────────┬─────────┘  │
                        │          │                  │            │
                        │          ▼                  ▼            │
                        │  ┌──────────────┐   ┌─────────────────┐  │
                        │  │ SQLite file  │   │ Azure OpenAI    │  │
                        │  │ (demo) ───►  │   │ (gpt-4o-mini)   │  │
                        │  │ Azure SQL /  │   │ UFR writer +    │  │
                        │  │ PostgreSQL   │   │ guidance RAG    │  │
                        │  │ (production) │   └─────────────────┘  │
                        │  └──────────────┘                        │
                        │                                          │
                        │  Key Vault (secrets) · App Insights      │
                        │  (monitoring) · Entra ID (roles)         │
                        └──────────────────────────────────────────┘
```

Why this shape: Static Web Apps gives the React frontend free hosting with
GitHub CI/CD built in (the same pattern as your other repos). App Service runs
FastAPI without you managing containers. The object model stays the single
enforcement point regardless of where it's hosted. Azure OpenAI replaces the
demo Claude wiring, matching the swap the app's AI tab already anticipates.

---

## 2. Prerequisites

- Azure subscription (free tier is fine: https://azure.microsoft.com/free)
- Azure CLI installed locally: `brew install azure-cli`, then `az login`
- Node 18+ and Python 3.11+ on your Mac
- The GitHub repo pushed and current

---

## 3. Step 1 — Prep the code (local, one-time)

The repo needs three small changes to be Azure-ready. Do these locally,
commit, and push.

### 3a. Scaffold the frontend as a Vite app

The `.jsx` currently runs as a Claude artifact; Azure needs a buildable
project around it.

```bash
cd pom-build-412tw
npm create vite@latest frontend-app -- --template react
cd frontend-app
npm install lucide-react
cp ../frontend/pom-build-412tw.jsx src/App.jsx
```

Edit `src/main.jsx` if needed so it renders `App` (the Vite default already
does). Test locally with `npm run dev`.

### 3b. Point the frontend at the API via environment variable

In `src/App.jsx`, add near the top:

```javascript
const API = import.meta.env.VITE_API_URL || "";
```

Then, as you wire tabs to the live API (marks, offsets, UFR funding), calls
become `fetch(`${API}/marks`, ...)`. For the first deployment the frontend
still works standalone with its embedded seed — wiring the API is the
follow-on step.

### 3c. Make FastAPI Azure-ready

In `backend/api.py`, add CORS so the Static Web App origin can call it:

```python
from fastapi.middleware.cors import CORSMiddleware
import os

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("FRONTEND_ORIGIN", "*")],
    allow_methods=["*"], allow_headers=["*"],
)
DB_PATH = os.environ.get("POM_DB_PATH", "pom29.db")
```

Add a `backend/startup.sh` (App Service will run this):

```bash
#!/bin/bash
python generate_artifacts.py   # seed the DB on first boot if absent
python -m uvicorn api:app --host 0.0.0.0 --port 8000
```

Commit and push:

```bash
git add -A && git commit -m "Azure-ready: Vite frontend, CORS, startup script" && git push
```

---

## 4. Step 2 — Create the resource group

**Portal:** Search "Resource groups" → **+ Create** → name
`rg-pom-build-412tw`, region **West US 3** (close to you) → Review + Create.

**CLI equivalent:**

```bash
az group create -n rg-pom-build-412tw -l westus3
```

---

## 5. Step 3 — Deploy the FastAPI backend to App Service

**Portal:**

1. Search "App Services" → **+ Create** → **Web App**
2. Resource group: `rg-pom-build-412tw`
3. Name: `pom-api-412tw` (becomes `pom-api-412tw.azurewebsites.net`)
4. Publish: **Code** · Runtime: **Python 3.11** · OS: **Linux**
5. Pricing plan: **B1** (or F1 Free to start — F1 sleeps when idle)
6. Review + Create → Create
7. After deploy, open the resource → **Deployment Center** → Source:
   **GitHub** → authorize → repo `edgar185/pom-build-412tw`, branch `main`.
   Azure writes a GitHub Actions workflow into your repo automatically.
8. **Configuration → General settings → Startup Command:**
   `bash backend/startup.sh`
   (If deploying only the `backend/` folder, set the Actions workflow's
   `package` path to `backend` — simplest is to let it deploy the whole repo
   and keep the startup command pathed as above with
   `cd backend && bash startup.sh`.)
9. **Configuration → Application settings** → add:
   - `POM_DB_PATH` = `/home/pom29.db`  (the `/home` share persists across
     restarts on App Service; the default working dir does not)
   - `SCM_DO_BUILD_DURING_DEPLOYMENT` = `true`  (pip installs
     `backend/requirements.txt` at deploy)

**CLI equivalent (steps 1–6):**

```bash
az appservice plan create -g rg-pom-build-412tw -n plan-pom --sku B1 --is-linux
az webapp create -g rg-pom-build-412tw -p plan-pom -n pom-api-412tw \
  --runtime "PYTHON:3.11"
az webapp config set -g rg-pom-build-412tw -n pom-api-412tw \
  --startup-file "cd backend && bash startup.sh"
```

**Verify:** browse to `https://pom-api-412tw.azurewebsites.net/docs` — the
FastAPI Swagger page should load, and `GET /pes` should return the 7 seeded
PEs. Role-gated endpoints still need the `X-Role: approver` header (use the
Swagger "Try it out" with a header, or curl).

---

## 6. Step 4 — Deploy the React frontend to Static Web Apps

**Portal:**

1. Search "Static Web Apps" → **+ Create**
2. Resource group: `rg-pom-build-412tw` · Name: `pom-ui-412tw` · Plan:
   **Free**
3. Source: **GitHub** → repo `edgar185/pom-build-412tw`, branch `main`
4. Build presets: **React** · App location: `/frontend-app` ·
   Output location: `dist`
5. Review + Create. Azure commits a GitHub Actions workflow; the first run
   builds and publishes automatically (watch it under the repo's Actions tab).
6. After deploy, open the resource → **Environment variables** → add
   `VITE_API_URL` = `https://pom-api-412tw.azurewebsites.net`
7. Back on the App Service: set `FRONTEND_ORIGIN` to the Static Web App URL
   (shown on its Overview page, like `https://calm-hill-xxxx.azurestaticapps.net`)
   so CORS locks to your frontend instead of `*`.

**Verify:** open the Static Web App URL — the full workspace should render:
balance strip, PE table, hamburger menu, BBP builder.

---

## 7. Step 5 — Azure OpenAI for the AI tab

1. Search "Azure OpenAI" → **+ Create** → resource group
   `rg-pom-build-412tw`, name `aoai-pom-412tw`, region with model
   availability (East US 2 works), pricing tier S0
2. Open the resource → **Azure AI Foundry portal** → **Deployments** →
   deploy `gpt-4o-mini` (cheap, plenty for justification drafting)
3. Grab the **endpoint** and **key** from Keys and Endpoint

Swap the frontend's demo Claude call for a backend endpoint (keys never
belong in browser code). Add to `backend/api.py`:

```python
@app.post("/ai/justify", dependencies=[Depends(require_role("submitter"))])
def ai_justify(body: dict):
    from openai import AzureOpenAI
    client = AzureOpenAI(
        azure_endpoint=os.environ["AOAI_ENDPOINT"],
        api_key=os.environ["AOAI_KEY"],
        api_version="2024-06-01")
    r = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": body["prompt"]}],
        max_tokens=600)
    return {"text": r.choices[0].message.content}
```

Store `AOAI_ENDPOINT`/`AOAI_KEY` as App Service **Application settings** for
now; the production move is **Key Vault references** — create a Key Vault,
add the key as a secret, give the App Service a managed identity with
"Key Vault Secrets User", and set the app setting to
`@Microsoft.KeyVault(SecretUri=...)`. Same pattern as your genai-pdf-chat
lab, minus keys ever living in code. This mirrors exactly what the app's AI
tab note anticipated: RAG over real guidance docs would add Azure AI Search
here as the retrieval layer.

---

## 8. Step 6 — Real roles with Entra ID (replaces the X-Role header)

The demo header auth becomes real identity in two moves:

1. Static Web Apps → **Authentication**: built-in Entra ID auth gives every
   request an `x-ms-client-principal` header containing the signed-in user
   and their app roles.
2. Entra ID → **App registrations** → your app → **App roles**: create
   `viewer`, `submitter`, `approver`; assign users under Enterprise
   Applications. The FastAPI `require_role` dependency then reads the
   principal header instead of `X-Role` — one function changes, nothing else.

---

## 9. Step 7 — Monitoring and cost control

- **Application Insights:** App Service → Application Insights → Enable.
  Free tier covers this traffic; you get request traces, failures, and the
  live metrics stream.
- **Costs:** Static Web Apps Free = $0; App Service F1 = $0 (sleeps) or
  B1 ≈ $13/mo; Azure OpenAI gpt-4o-mini = pennies at this usage; SQLite = $0.
  Set a **budget alert**: Cost Management → Budgets → $15/mo with an email
  alert.
- **Teardown when done:** `az group delete -n rg-pom-build-412tw` removes
  everything in one command.

---

## 10. Production hardening path (when it stops being a demo)

1. **SQLite → Azure Database for PostgreSQL Flexible Server** (B1ms burstable
   tier). `pom_db.py` is the only file that changes — swap `sqlite3` for
   `psycopg`, keep the same schema. The App Service connects via connection
   string in Key Vault.
2. **Scenarios out of memory** — the API's in-memory `_scenarios` dict
   becomes a table (survives restarts and scales past one instance).
3. **Push-sheet round-trip via Blob Storage** — upload the xlsx to a
   container, an Azure Function trigger runs `import_marks.py`, results land
   back in the DB.
4. **IL4/IL5 reality check** — for actual POM data: Azure Government region,
   Cloud One provisioning, CAC auth via the platform IdP, and the Azure
   OpenAI piece becomes Azure OpenAI in Azure Government (or the approved
   GenAI service of record). Architecture unchanged; paperwork substantial.

---

## Quick-reference: full CLI deployment in one block

```bash
az login
az group create -n rg-pom-build-412tw -l westus3
az appservice plan create -g rg-pom-build-412tw -n plan-pom --sku B1 --is-linux
az webapp create -g rg-pom-build-412tw -p plan-pom -n pom-api-412tw --runtime "PYTHON:3.11"
az webapp config set -g rg-pom-build-412tw -n pom-api-412tw --startup-file "cd backend && bash startup.sh"
az webapp config appsettings set -g rg-pom-build-412tw -n pom-api-412tw \
  --settings POM_DB_PATH=/home/pom29.db SCM_DO_BUILD_DURING_DEPLOYMENT=true
az staticwebapp create -g rg-pom-build-412tw -n pom-ui-412tw \
  --source https://github.com/edgar185/pom-build-412tw --branch main \
  --app-location "frontend-app" --output-location "dist" --login-with-github
```

All data notional. Not for use with actual budget figures on unaccredited systems.
