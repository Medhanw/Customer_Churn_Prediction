# Retainly — Customer Data Intelligence Platform

> **Turn Customer Data Into Intelligence.**
> A full-stack SaaS customer analytics, dataset profiling, and churn prediction platform built with FastAPI, React 19, Scikit-learn, PostgreSQL, and Docker.

[![Python 3.11](https://img.shields.io/badge/Python-3.11-123B68?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-3478F6?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React 19](https://img.shields.io/badge/React-19-3478F6?logo=react&logoColor=white)](https://react.dev/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.6.1-FFC928?logo=scikit-learn&logoColor=123B68)](https://scikit-learn.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-123B68?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-3478F6?logo=docker&logoColor=white)](https://www.docker.com/)

---

## 1. Platform Overview

**Retainly** transforms raw customer data into actionable retention intelligence inside an isolated, multi-user SaaS workspace:

- **Clean Onboarding & Welcome Home**: New or unselected sessions open to a clean Welcome Dashboard—never displaying stale visualizations, another user's data, or hardcoded sample charts.
- **Dynamic Dataset Studio**: Upload `.csv`, `.xlsx`, or `.xls` customer datasets, inspect data quality diagnostics, map churn target columns interactively, and explore dynamic segment and distribution charts.
- **Dynamic Model Evaluation**: Evaluates the trained `GradientBoostingClassifier` (`scikit-learn==1.6.1`) dynamically against any uploaded dataset that carries compatible features and verified actual churn labels—computing real Accuracy, Precision, Recall, F1-Score, ROC-AUC, Confusion Matrix, and Classification Report per dataset. When incompatible or unlabeled, Retainly explains exact missing features or marks evaluation unavailable without fabricating metrics.
- **Dataset-Scoped Reports & Directory**: Customer Directory, Customer Analytics, Model Performance, Retention Insights, and PDF/CSV Reports all stay strictly synchronized with the user's currently selected dataset.

---

## 2. Main Features

- **Public SaaS Landing Page**: Modern light-themed (`#FFFFFF`, `#EAF3FF`, `#123B68`, `#3478F6`, `#FFC928`) introduction and workflow overview.
- **Complete Authentication, Email Password Recovery & Multi-User Isolation**:
  - Registration, login, remember-me sessions, logout, Argon2 password hashing, JWT tokens (`token_version` session invalidation + HttpOnly cookie & Bearer support).
  - Production-ready email password recovery (`POST /auth/forgot-password`, `GET /auth/reset-password/validate`, `POST /auth/reset-password`) supporting **SMTP** and **Resend**, SHA-256 single-use expiring tokens, sliding-window rate limiting, anti-enumeration responses, and transactional session revocation.
  - Backend ownership verification (`owner_id == current_user.id`) enforced across all datasets, evaluations, directory queries, AI conversations, and reports.
- **Retainly AI Data Intelligence Assistant (`/app/assistant`)**:
  - Dataset-aware conversational AI assistant connected via configurable **Google Gemini** or **OpenAI / OpenAI-compatible** tool-calling providers (`backend/services/llm_service.py`).
  - Executes 15 whitelisted read-only Pandas & ML tools (`backend/services/assistant_tools.py`) directly on the user's selected dataset—producing verified churn rates, cohort comparisons, filtered customer counts, empirical insights, inline **Recharts** visualizations, and persistent per-dataset chat histories.
- **Executive Welcome & Dataset Overview**:
  - Welcome hero, 5 platform overview cards, 5-step getting started workflow, and user-specific Recent Datasets list when no dataset is selected.
  - Dynamic KPIs, interactive Recharts visualizations, and dataset-specific Model Performance panel once a dataset is selected.
- **Customer Analytics & Directory**:
  - Segment churn analysis and numerical comparisons for the selected dataset.
  - Searchable, sortable, filterable, paginated Customer Directory with fallback row identifiers (`ROW-1`, `ROW-2`, ...) when no ID column exists, and no churn labels shown when a dataset has no churn target.
- **Predict Churn (Single & Compatible Batch)**:
  - Interactive 19-feature prediction form and compatible CSV/Excel batch scoring using the preserved Gradient Boosting pipeline.
- **Dataset-Scoped PDF & CSV Reports**:
  - Locked until a dataset is uploaded and successfully processed.
  - Generates vector-charted PDF audits and CSV exports strictly for the active dataset, conditionally including Model Evaluation only when valid.

---

## 3. System Architecture

```mermaid
flowchart TD
    Browser["React 19 + Vite SPA (Nginx / Vite Dev)"]
    API["FastAPI Modular Backend"]
    Auth["Auth & Ownership Layer (Argon2 + JWT + Email Recovery)"]
    ML["Gradient Boosting ML Pipeline (scikit-learn 1.6.1)"]
    Studio["Dataset Studio, Profiling & Dynamic Evaluation"]
    AI["Retainly AI Assistant (Gemini / OpenAI + Controlled Pandas Tools)"]
    Reports["ReportLab PDF (with Vector Charts) & CSV Engine"]
    DB[("PostgreSQL 16 / SQLite Local")]
    Storage[("Isolated User Storage Volumes (Uploads & Reports)")]
    Assets[("Preserved Model Artifacts (Models/)")]

    Browser -->|HTTPS / JSON / SSE| API
    API --> Auth
    Auth --> DB
    API --> ML
    API --> Studio
    API --> AI
    API --> Reports
    ML --> Assets
    AI --> Studio
    AI --> ML
    AI --> DB
    Studio --> Storage
    Studio --> DB
    Reports --> Storage
    Reports --> DB
```

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite, React Router DOM, Recharts, Lucide React, Axios |
| **Backend** | Python 3.11, FastAPI, Pydantic v2, Uvicorn |
| **Machine Learning** | Scikit-learn 1.6.1 (`GradientBoostingClassifier`), Joblib, Pandas, NumPy |
| **Excel & Reporting** | OpenPyXL (`.xlsx`), xlrd (`.xls`), ReportLab (PDF + vector bar charts) |
| **Database & Auth** | PostgreSQL 16 (production/Docker), SQLite (local fallback), SQLAlchemy 2.x, Argon2 (`argon2-cffi`), PyJWT |
| **DevOps & CI** | Docker, Docker Compose, Nginx reverse proxy, GitHub Actions |
| **Testing** | Pytest, ESLint, Vite Production Build |

---

## 5. Dynamic Model Evaluation vs. General Dataset Analytics

1. **General Dataset Analytics (`/datasets/{id}/analytics`)**: Works on **any** uploaded CSV/Excel customer dataset. Profiles missingness, duplicates, categorical segments, numerical distributions, and empirical insights (clearly distinguishing correlation from causation).
2. **Dynamic Model Evaluation (`/datasets/{id}/model-evaluation`)**:
   - Checks that the dataset contains a mapped churn target column (`positive_label` vs `negative_label`) AND all 19 raw features expected by the preserved Telco `GradientBoostingClassifier` pipeline (`TenureGroup`, `TotalServices`, `HasTechSupport`, `TenureCategory`, `AverageMonthlySpending`, `AdditionalServicesCount`, `ChargesCategory` engineered identically to training).
   - Computes real-time **Accuracy**, **Precision**, **Recall**, **F1-Score**, **ROC-AUC** (when both classes exist), **Confusion Matrix**, and **Classification Report** on valid rows.
   - If no churn target exists: returns `"Model evaluation unavailable — this dataset does not contain verified actual churn labels."`
   - If required columns are missing: lists exact missing columns without displaying fabricated or Telco-dataset metrics.

---

## 6. Local Setup & Execution

### Backend Setup
```bash
python -m venv backend/.venv

# Windows PowerShell:
backend\.venv\Scripts\Activate.ps1
# Windows CMD:
backend\.venv\Scripts\activate.bat
# Linux / macOS:
source backend/.venv/bin/activate

pip install -r backend/requirements.txt
uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`**.

*(Windows shortcut scripts `run_backend.bat` and `run_frontend.bat` are included in the repository root.)*

---

## 7. Docker & Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Services started:
- **`db`**: `postgres:16-alpine` with persistent volume `retainly_pgdata` and `pg_isready` healthcheck.
- **`backend`**: FastAPI + `scikit-learn==1.6.1` with persistent volumes `retainly_uploads` and `retainly_reports`.
- **`frontend`**: Multi-stage Node 22 + Nginx SPA serving on `http://localhost:5173` and proxying `/api/*` to `backend:8000`.

---

## 8. Testing & Verification

```bash
# Backend automated pytest suite
backend\.venv\Scripts\pytest.exe backend/tests -v

# Frontend ESLint & Vite build
cd frontend
npm run lint
npm run build
```

---

## 9. Email Recovery & AI Assistant Configuration

Copy [`.env.example`](.env.example) to `.env` and configure the following environment variables:

### Email Delivery (SMTP or Resend)
- **SMTP (`EMAIL_PROVIDER=smtp`)**: Set `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME`, `SMTP_HOST`, `SMTP_PORT` (`587` TLS / `465` SSL), `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_USE_TLS`, and `FRONTEND_BASE_URL` (e.g., `http://localhost:5173`).
- **Resend (`EMAIL_PROVIDER=resend`)**: Set `RESEND_API_KEY` and a verified `EMAIL_FROM_ADDRESS`.

### AI Data Intelligence Assistant (`GEMINI` or `OPENAI`)
- **Google Gemini**: Set `LLM_PROVIDER=gemini` (or `auto`), `GEMINI_API_KEY`, and `GEMINI_MODEL` (default `gemini-3.5-flash`).
- **OpenAI / Compatible**: Set `LLM_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL` (default `gpt-4o-mini`), and `OPENAI_BASE_URL`.
- When no LLM API key is configured, Retainly AI reports configuration status explicitly rather than fabricating answers.

---

## 10. Known Limitations

- **External Credentials**: Live email sending and live LLM responses require valid `SMTP_*` / `RESEND_API_KEY` and `GEMINI_API_KEY` / `OPENAI_API_KEY` values in `.env`.
- **Schema Scope of Pre-Trained Model**: The preserved `GradientBoostingClassifier` evaluates datasets matching the 19-feature Telco schema; arbitrary schemas receive full exploratory analytics, AI tool analysis, directory, and reporting without model evaluation.
