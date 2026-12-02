# ChurnIQ — Intelligent Customer Churn Prediction & Retention Analytics Platform

> **An enterprise-grade Machine Learning and Business Intelligence platform transforming raw telecommunications customer behavior data into real-time churn predictions, risk stratification, and actionable customer retention playbooks.**

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.6.1-F7931E?logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
[![Vite](https://img.shields.io/badge/Vite-8.0-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Status](https://img.shields.io/badge/Build-Passing-10B981)](#)

---

## 1. Executive Summary & Problem Statement

Customer attrition is one of the most critical challenges confronting subscription and telecommunications enterprises. Acquiring a replacement subscriber costs significantly more than retaining an existing account. Without predictive visibility, customer success teams are forced into a reactive posture—intervening only after a cancellation request has been lodged.

**ChurnIQ** bridges the gap between raw data science and commercial decision-making. By leveraging a calibrated **Gradient Boosting** classification pipeline alongside an interactive dashboard, ChurnIQ enables customer success managers, business analysts, and executives to:

1. **Monitor Portfolio Health**: Dynamically track overall churn rate (26.54% benchmark), active subscribers, and monthly recurring revenue (MRR) at risk across 7,043 verified customer accounts.
2. **Predict Individual & Batch Attrition**: Estimate churn probabilities in real time for individual customer profiles or upload full CSV batches for high-throughput scoring.
3. **Calibrate Actionable Risk Tiers**: Segment accounts into Low (<30%), Medium (30%–60%), and High (>60%) risk tiers backed by empirical cross-validation.
4. **Deploy Tailored Retention Playbooks**: Prescribe automated, high-leverage interventions (e.g., annual contract conversion discounts, automated payment migration incentives, proactive onboarding milestones).
5. **Generate Audit Reports**: Produce publication-ready executive PDF audits and sanitized CSV extracts on demand.

---

## 2. Key Features

- **Dynamic Executive Dashboard**: Calculates portfolio KPIs (Total, Active, Churned, Rate, Monthly Averages, High-Risk Accounts) dynamically from the dataset with interactive multi-parameter filtering (Contract, Internet Service, Payment Method, Tenure).
- **Behavioral Visualizations**: 7 Recharts data visualizations including Donut Churn Breakdown, Contract Duration comparisons, Tenure Cohort distributions, Payment Method risks, and Monthly Spending brackets.
- **Deep Customer Analytics**: Demographic and service adoption comparisons analyzing the retention impact of Tech Support, Online Security, and Multi-Service bundling.
- **Searchable Customer Directory**: Paginated, filterable, and sortable directory of all 7,043 customer accounts with instant 360-degree customer profile modal views.
- **Real-Time Single & Batch ML Prediction**:
  - Interactive customer form with one-click interview demo presets (*High-Risk Sample*, *Loyal Customer Sample*, *Average Customer Sample*).
  - High-throughput CSV batch prediction engine with column validation, summary metrics, and CSV export.
- **Empirical Retention Insights**: Identifies vulnerable cohorts (e.g., Month-to-month contracts at 42.7% churn vs 11.3% for annual contracts) and estimates potential MRR recovery.
- **Executive PDF & CSV Reports**: Server-side ReportLab document generation delivering branded executive audit PDFs with model metadata and key tables.

---

## 3. System Architecture

```mermaid
flowchart TD
    subgraph UI ["Frontend (React 19 + Vite)"]
        A[Overview Dashboard]
        B[Customer Analytics]
        C[Customer Directory]
        D[Predict Churn Form & Batch CSV]
        E[Retention Insights]
        F[Reports & PDF Generator]
    end

    subgraph API ["Backend API (FastAPI)"]
        G[REST API Endpoints]
        H[Analytics Service & In-Memory Cache]
        I[Model Service & Feature Engineering]
        J[Report Service & ReportLab PDF Generator]
    end

    subgraph ML ["Machine Learning Pipeline"]
        K[Data Preprocessor / SimpleImputer / StandardScaler / OneHotEncoder]
        L[GradientBoostingClassifier 200 Trees]
        M[Risk Stratification Engine: Low, Med, High]
    end

    subgraph Storage ["Dataset & Model Artifacts"]
        N[(customer_churn_cleaned.csv / customer_risk_report.csv)]
        O[(customer_churn_model.pkl - scikit-learn 1.6.1)]
        P[(feature_columns.json / model_metadata.pkl)]
    end

    UI -->|HTTP / JSON / Multipart| G
    G --> H
    G --> I
    G --> J
    H --> N
    I --> K
    K --> L
    L --> M
    I --> O
    I --> P
```

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| **Data Science & ML** | Python 3.11, Scikit-learn 1.6.1, Pandas, NumPy, Joblib |
| **Backend REST API** | FastAPI, Uvicorn, Pydantic v2, Python-Multipart |
| **Document Generation** | ReportLab 5.1+ (Vector PDF generation), CSV Engine |
| **Frontend UI/UX** | React 19, Vite, Recharts, Lucide React, Axios, CSS Design Tokens |
| **Testing & Quality** | Pytest, Pytest-AnyIO, HTTPX |

---

## 5. Machine Learning Pipeline & Architecture

### Model Specifications
- **Algorithm**: `GradientBoostingClassifier`
- **Serialization Framework**: `scikit-learn 1.6.1`
- **Hyperparameter Configuration**:
  - `n_estimators`: 200
  - `learning_rate`: 0.05
  - `max_depth`: 2
  - `random_state`: 42

### Feature Engineering (26 Total Features)
The model consumes **19 raw customer attributes** and **7 engineered features**:

1. **TenureGroup**: Binned customer tenure `['0-12 Months', '13-24 Months', '25-48 Months', '49-60 Months', '61-72 Months']`.
2. **TotalServices**: Sum of active digital services (`OnlineSecurity`, `OnlineBackup`, `DeviceProtection`, `TechSupport`, `StreamingTV`, `StreamingMovies`).
3. **HasTechSupport**: Binary indicator (`1` if `TechSupport == 'Yes'`, else `0`).
4. **TenureCategory**: Cohort classification `['New', 'Medium', 'Long', 'Loyal']`.
5. **AverageMonthlySpending**: `TotalCharges / tenure` (handled safely for zero tenure).
6. **AdditionalServicesCount**: Count of selected optional services.
7. **ChargesCategory**: Monthly charge bracket `['Low', 'Medium', 'High', 'Very High']`.

### Model Evaluation Performance (Held-out Test Set)

| Metric | Score | Interpretation |
|---|---|---|
| **ROC-AUC** | **0.8454** | Strong discriminative ability between churn and active classes |
| **Accuracy** | **79.84%** | Baseline accuracy across balanced test partition |
| **Precision** | **65.52%** | High certainty when customer is flagged for churn |
| **Recall** | **50.80%** | Captures over half of all true attrition events |
| **F1-Score** | **0.5723** | Harmonized balance between precision and recall |

### Calibrated Risk Categories

- **Low Risk** (`< 30.0%` probability): 4,368 accounts (62.0%) — Stable subscribers, multi-year contracts.
- **Medium Risk** (`30.0% – 60.0%` probability): 1,724 accounts (24.5%) — Attrition signals present; automated engagement recommended.
- **High Risk** (`> 60.0%` probability): 951 accounts (13.5%) — Severe churn likelihood; immediate priority retention outreach required.

---

## 6. Project Directory Structure

```text
Customer_Churn_Prediction/
│
├── backend/
│   ├── .venv/                   # Isolated virtual environment (Python 3.11 + scikit-learn 1.6.1)
│   ├── routes/                  # API routers
│   ├── schemas.py               # Pydantic v2 schemas and validation models
│   ├── services/
│   │   ├── model_service.py     # Pipeline loading, feature engineering, single/batch prediction
│   │   ├── analytics_service.py # Dataset loading, dynamic KPI calculations, cohort filters
│   │   └── report_service.py    # ReportLab PDF generation and CSV exports
│   ├── tests/
│   │   └── test_api.py          # Pytest suite verifying endpoints, prediction, and reports
│   ├── app.py                   # FastAPI application initialization & CORS config
│   └── requirements.txt         # Pinned backend dependencies
│
├── frontend/
│   ├── public/                  # Static assets
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js        # Centralized Axios API client
│   │   ├── components/
│   │   │   ├── Sidebar.jsx      # Navigation sidebar with branding & active states
│   │   │   ├── Topbar.jsx       # Real-time health badge, dataset stats & breadcrumbs
│   │   │   └── CustomerModal.jsx# 360-degree customer profile drawer & action checklist
│   │   ├── pages/
│   │   │   ├── Overview.jsx     # Executive KPI cards, filters, and 7 Recharts visualisations
│   │   │   ├── Analytics.jsx    # Demographics & service adoption analysis
│   │   │   ├── Directory.jsx    # Searchable, filterable, sortable, paginated customer table
│   │   │   ├── Predict.jsx      # Single customer prediction & batch CSV upload
│   │   │   ├── Retention.jsx    # Data-driven retention insight playbooks & MRR at risk
│   │   │   ├── Reports.jsx      # PDF audit generator & CSV data exports
│   │   │   └── Settings.jsx     # System architecture, hyperparams, and risk calibration
│   │   ├── App.jsx              # Main routing and dashboard shell
│   │   ├── App.css              # Custom design system styles & animations
│   │   ├── index.css            # Color variables & typography tokens
│   │   └── main.jsx             # React entry point
│   ├── package.json
│   └── vite.config.js
│
├── Data/
│   ├── customer_churn_cleaned.csv # Cleaned dataset (7,043 rows, TotalCharges imputed)
│   ├── customer_risk_report.csv   # Dataset with probabilities and recommendations
│   ├── dashboard_metrics.csv      # Precomputed summary verification benchmark
│   └── model_comparison_results.csv # Cross-model benchmarking table
│
├── Models/
│   ├── customer_churn_model.pkl   # Serialized Pipeline (scikit-learn 1.6.1)
│   ├── feature_columns.json       # Exact 26 feature ordering required by pipeline
│   ├── model_classes.json         # Class labels [0, 1]
│   └── model_metadata.pkl         # Verified evaluation metrics
│
├── Images/                        # 34 EDA PNG visualizations & ROC curves from notebook
├── Customer_Churn_Prediction.ipynb# Complete Data Science & model training notebook
├── conftest.py                    # Root pytest configuration
├── .gitignore                     # Git ignore rules
└── README.md                      # Comprehensive project documentation
```

---

## 7. Local Setup & Installation Instructions

### Prerequisites
- **Python 3.11**
- **Node.js 18+ & npm**
- **Git**

---

### Step 1: Clone Repository & Create Backend Virtual Environment

```bash
git clone <repository_url>
cd Customer_Churn_Prediction

# Create isolated Python virtual environment inside backend/
python -m venv backend/.venv

# Activate virtual environment
# On Windows (PowerShell):
backend\.venv\Scripts\Activate.ps1
# On Windows (CMD):
backend\.venv\Scripts\activate.bat
# On Linux/macOS:
source backend/.venv/bin/activate
```

---

### Step 2: Install Backend Dependencies

```bash
pip install -r backend/requirements.txt
```

> **Important**: Ensure `scikit-learn==1.6.1` is installed to match the model serialization format.

---

### Step 3: Run Backend Tests

Verify that all unit tests, model prediction routines, and reporting endpoints pass:

```bash
pytest backend/tests/test_api.py -v
```

Expected result: `8 passed`

---

### Step 4: Launch Backend API Server

```bash
# From project root:
uvicorn backend.app:app --host 127.0.0.1 --port 8000 --reload
```

The API will be available at:
- Interactive Swagger API Documentation: `http://127.0.0.1:8000/docs`
- Redoc API Documentation: `http://127.0.0.1:8000/redoc`
- Health Check: `http://127.0.0.1:8000/health`

---

### Step 5: Install Frontend Dependencies & Start Development Server

In a new terminal window:

```bash
cd frontend
npm install
npm run dev
```

Open your browser at `http://localhost:5173` to explore **ChurnIQ**.

---

## 8. API Endpoint Documentation

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | API status and loaded feature counts |
| `GET` | `/health` | System health check and dataset record counts |
| `GET` | `/model-info` | Gradient Boosting metadata, test metrics, and hyperparams |
| `POST` | `/predict` | Predict single customer churn, probability, and retention actions |
| `POST` | `/predict/batch` | Upload CSV for batch prediction and summary metrics |
| `GET` | `/analytics/overview` | Dynamic KPI calculations with multi-filter query support |
| `GET` | `/analytics/churn-distribution`| Active vs Churned counts and percentages |
| `GET` | `/analytics/contract` | Churn rates grouped by contract type |
| `GET` | `/analytics/tenure` | Churn rates grouped by tenure cohorts |
| `GET` | `/analytics/internet-service`| Churn rates grouped by internet service type |
| `GET` | `/analytics/payment-method` | Churn rates grouped by billing payment method |
| `GET` | `/analytics/monthly-charges` | Churn rates grouped by monthly spending brackets |
| `GET` | `/analytics/risk-distribution`| Low, Medium, and High calibrated risk tiers |
| `GET` | `/analytics/customer-segments`| Demographic and add-on service adoption breakdowns |
| `GET` | `/retention/insights` | Quantified empirical retention opportunities & revenue at risk |
| `GET` | `/customers` | Filterable, searchable, and paginated customer directory |
| `GET` | `/customers/{id}` | Complete 360-degree customer profile and action checklist |
| `GET` | `/reports/download/customers` | Export sanitized customer dataset as CSV |
| `GET` | `/reports/download/analytics` | Export analytics summary as CSV |
| `GET` | `/reports/generate-pdf` | Stream publication-ready executive retention audit PDF |

---

## 9. Design System & Accessibility

ChurnIQ strictly employs a high-contrast enterprise theme:

- **Midnight Black (`#0B0B0F`)**: Core surfaces, dark elevation, sidebar background.
- **Pure White (`#FFFFFF`)**: Primary typography and high-contrast data series.
- **Vibrant Golden Yellow (`#FFC928`)**: Key metrics, primary CTAs, active navigation items.
- **Risk Indicators**: Emerald Green (`#10B981`) for Low Risk, Amber (`#FFC928`) for Medium Risk, Crimson (`#EF4444`) for High Risk.

---

## 10. Verification & Demonstration Guidelines

### Live Technical Interview Demo Flow:
1. **Overview Dashboard**: Demonstrate dynamic KPI recalculation by filtering `Contract = Month-to-month` and observing the churn rate rise from `26.54%` to `42.71%`.
2. **Customer Analytics**: Highlight the protective moat of multi-service bundling and Tech Support adoption.
3. **Customer Directory**: Search customer `7590-VHVEG`, inspect their individual profile drawer, and review their tailored retention action checklist.
4. **Predict Churn**:
   - Click **"Load High-Risk Sample"** and run inference to observe an `85%+` probability score, `High Risk Tier`, and specific mitigation actions.
   - Click **"Load Loyal Subscriber"** to demonstrate low attrition risk (`<10%`).
   - Switch to **Batch CSV Scoring**, download the template, upload, and inspect the instant batch distribution table.
5. **Reports**: Click **"Generate & Download PDF Audit"** to showcase the dynamically compiled executive document.

---

## 11. Author & Attribution

**Medha Wadekar**  
*Computer Science Engineering | AI, Data Science & Full-Stack Machine Learning*  
*Specializing in Predictive Analytics, Machine Learning Engineering, and Enterprise SaaS Systems.*

---

⭐ *ChurnIQ — Bridging Data Science, Machine Learning, and Enterprise Retention Strategy.*
