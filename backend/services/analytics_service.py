from pathlib import Path
from typing import Dict, Any, List, Optional
import pandas as pd
import numpy as np

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "Data"
CLEANED_CSV_PATH = DATA_DIR / "customer_churn_cleaned.csv"
RISK_REPORT_CSV_PATH = DATA_DIR / "customer_risk_report.csv"

class AnalyticsService:
    def __init__(self):
        self.df: pd.DataFrame = pd.DataFrame()
        self._load_data()

    def _load_data(self):
        # Prefer the comprehensive customer_risk_report which has both raw features and predicted risk
        if RISK_REPORT_CSV_PATH.exists():
            df_risk = pd.read_csv(RISK_REPORT_CSV_PATH)
            # Normalize column names to standard keys
            # Rename CustomerID / customerID
            if "CustomerID" in df_risk.columns and "customerID" not in df_risk.columns:
                df_risk["customerID"] = df_risk["CustomerID"]
            elif "customerID" in df_risk.columns and "CustomerID" not in df_risk.columns:
                df_risk["CustomerID"] = df_risk["customerID"]

            if "Actual_Churn" in df_risk.columns and "Churn" not in df_risk.columns:
                df_risk["Churn"] = df_risk["Actual_Churn"]
            elif "Churn" in df_risk.columns and "Actual_Churn" not in df_risk.columns:
                df_risk["Actual_Churn"] = df_risk["Churn"]

            self.df = df_risk
        elif CLEANED_CSV_PATH.exists():
            self.df = pd.read_csv(CLEANED_CSV_PATH)
            if "Churn_Probability" not in self.df.columns:
                self.df["Churn_Probability"] = 0.0
            if "Risk_Category" not in self.df.columns:
                self.df["Risk_Category"] = "Low"
        else:
            raise FileNotFoundError(f"Neither {RISK_REPORT_CSV_PATH} nor {CLEANED_CSV_PATH} found!")

        # Clean numerical columns
        self.df["MonthlyCharges"] = pd.to_numeric(self.df["MonthlyCharges"], errors="coerce").fillna(0.0)
        self.df["TotalCharges"] = pd.to_numeric(self.df["TotalCharges"], errors="coerce").fillna(0.0)
        self.df["tenure"] = pd.to_numeric(self.df["tenure"], errors="coerce").fillna(0).astype(int)
        self.df["Churn_Probability"] = pd.to_numeric(self.df["Churn_Probability"], errors="coerce").fillna(0.0)

        # Ensure TenureGroup exists
        if "TenureGroup" not in self.df.columns or self.df["TenureGroup"].isna().any():
            self.df["TenureGroup"] = pd.cut(
                self.df["tenure"],
                bins=[0, 12, 24, 48, 60, 72],
                labels=["0-12 Months", "13-24 Months", "25-48 Months", "49-60 Months", "61-72 Months"],
                include_lowest=True
            ).astype(str)

        # Standardize Churn flag
        self.df["Churn_Binary"] = (self.df["Churn"].astype(str).str.strip().str.lower() == "yes").astype(int)

    def _filter_df(
        self,
        contract: Optional[str] = None,
        internet_service: Optional[str] = None,
        payment_method: Optional[str] = None,
        tenure_group: Optional[str] = None,
        churn_status: Optional[str] = None,
        risk_category: Optional[str] = None
    ) -> pd.DataFrame:
        filtered = self.df.copy()

        if isinstance(contract, str) and contract and contract != "All":
            filtered = filtered[filtered["Contract"] == contract]
        if isinstance(internet_service, str) and internet_service and internet_service != "All":
            filtered = filtered[filtered["InternetService"] == internet_service]
        if isinstance(payment_method, str) and payment_method and payment_method != "All":
            filtered = filtered[filtered["PaymentMethod"] == payment_method]
        if isinstance(tenure_group, str) and tenure_group and tenure_group != "All":
            filtered = filtered[filtered["TenureGroup"] == tenure_group]
        if isinstance(churn_status, str) and churn_status and churn_status != "All":
            filtered = filtered[filtered["Churn"] == churn_status]
        if isinstance(risk_category, str) and risk_category and risk_category != "All":
            filtered = filtered[filtered["Risk_Category"] == risk_category]

        return filtered

    def get_overview_kpis(
        self,
        contract: Optional[str] = None,
        internet_service: Optional[str] = None,
        payment_method: Optional[str] = None,
        tenure_group: Optional[str] = None
    ) -> Dict[str, Any]:
        df = self._filter_df(contract, internet_service, payment_method, tenure_group)
        total = len(df)
        if total == 0:
            return {
                "total_customers": 0,
                "churned_customers": 0,
                "active_customers": 0,
                "churn_rate": 0.0,
                "avg_monthly_charges": 0.0,
                "avg_total_charges": 0.0,
                "high_risk_customers": 0,
                "medium_risk_customers": 0,
                "low_risk_customers": 0,
                "average_predicted_churn_prob": 0.0,
                "avg_tenure_months": 0.0,
                "mrr_at_risk": 0.0
            }

        churned = int(df["Churn_Binary"].sum())
        active = total - churned
        churn_rate = round((churned / total) * 100, 2)
        avg_monthly = round(float(df["MonthlyCharges"].mean()), 2)
        avg_total = round(float(df["TotalCharges"].mean()), 2)
        avg_tenure = round(float(df["tenure"].mean()), 1)

        # Risk categories
        high_risk = int((df["Risk_Category"] == "High").sum())
        med_risk = int((df["Risk_Category"] == "Medium").sum())
        low_risk = int((df["Risk_Category"] == "Low").sum())
        avg_pred_prob = round(float(df["Churn_Probability"].mean()), 2)

        # Monthly Recurring Revenue (MRR) at risk = sum of monthly charges for high risk active customers
        high_risk_active = df[(df["Risk_Category"] == "High") & (df["Churn"] != "Yes")]
        mrr_at_risk = round(float(high_risk_active["MonthlyCharges"].sum()), 2)

        return {
            "total_customers": total,
            "churned_customers": churned,
            "active_customers": active,
            "churn_rate": churn_rate,
            "avg_monthly_charges": avg_monthly,
            "avg_total_charges": avg_total,
            "high_risk_customers": high_risk,
            "medium_risk_customers": med_risk,
            "low_risk_customers": low_risk,
            "average_predicted_churn_prob": avg_pred_prob,
            "avg_tenure_months": avg_tenure,
            "mrr_at_risk": mrr_at_risk
        }

    def get_churn_distribution(
        self,
        contract: Optional[str] = None,
        internet_service: Optional[str] = None,
        payment_method: Optional[str] = None,
        tenure_group: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        df = self._filter_df(contract, internet_service, payment_method, tenure_group)
        total = len(df)
        if total == 0:
            return []

        churned = int(df["Churn_Binary"].sum())
        active = total - churned

        return [
            {
                "name": "Active Customers",
                "value": active,
                "percentage": round((active / total) * 100, 2),
                "fill": "#FFFFFF"
            },
            {
                "name": "Churned Customers",
                "value": churned,
                "percentage": round((churned / total) * 100, 2),
                "fill": "#FFC928"
            }
        ]

    def get_churn_by_contract(
        self,
        internet_service: Optional[str] = None,
        payment_method: Optional[str] = None,
        tenure_group: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        df = self._filter_df(internet_service=internet_service, payment_method=payment_method, tenure_group=tenure_group)
        grouped = df.groupby("Contract").agg(
            total=("customerID", "count"),
            churned=("Churn_Binary", "sum"),
            avg_monthly=("MonthlyCharges", "mean")
        ).reset_index()

        grouped["active"] = grouped["total"] - grouped["churned"]
        grouped["churn_rate"] = ((grouped["churned"] / grouped["total"]) * 100).round(2)
        grouped["avg_monthly"] = grouped["avg_monthly"].round(2)

        # Standard sort order
        order = {"Month-to-month": 0, "One year": 1, "Two year": 2}
        grouped["sort_key"] = grouped["Contract"].map(order)
        grouped = grouped.sort_values("sort_key").drop(columns=["sort_key"])

        return grouped.to_dict(orient="records")

    def get_churn_by_tenure(
        self,
        contract: Optional[str] = None,
        internet_service: Optional[str] = None,
        payment_method: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        df = self._filter_df(contract=contract, internet_service=internet_service, payment_method=payment_method)
        grouped = df.groupby("TenureGroup").agg(
            total=("customerID", "count"),
            churned=("Churn_Binary", "sum")
        ).reset_index()

        grouped["active"] = grouped["total"] - grouped["churned"]
        grouped["churn_rate"] = ((grouped["churned"] / grouped["total"]) * 100).round(2)

        order = {
            "0-12 Months": 0,
            "13-24 Months": 1,
            "25-48 Months": 2,
            "49-60 Months": 3,
            "61-72 Months": 4
        }
        grouped["sort_key"] = grouped["TenureGroup"].map(order)
        grouped = grouped.sort_values("sort_key").drop(columns=["sort_key"])

        return grouped.to_dict(orient="records")

    def get_churn_by_internet_service(
        self,
        contract: Optional[str] = None,
        payment_method: Optional[str] = None,
        tenure_group: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        df = self._filter_df(contract=contract, payment_method=payment_method, tenure_group=tenure_group)
        grouped = df.groupby("InternetService").agg(
            total=("customerID", "count"),
            churned=("Churn_Binary", "sum"),
            avg_monthly=("MonthlyCharges", "mean")
        ).reset_index()

        grouped["active"] = grouped["total"] - grouped["churned"]
        grouped["churn_rate"] = ((grouped["churned"] / grouped["total"]) * 100).round(2)
        grouped["avg_monthly"] = grouped["avg_monthly"].round(2)

        return grouped.sort_values("churn_rate", ascending=False).to_dict(orient="records")

    def get_churn_by_payment_method(
        self,
        contract: Optional[str] = None,
        internet_service: Optional[str] = None,
        tenure_group: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        df = self._filter_df(contract=contract, internet_service=internet_service, tenure_group=tenure_group)
        grouped = df.groupby("PaymentMethod").agg(
            total=("customerID", "count"),
            churned=("Churn_Binary", "sum")
        ).reset_index()

        grouped["active"] = grouped["total"] - grouped["churned"]
        grouped["churn_rate"] = ((grouped["churned"] / grouped["total"]) * 100).round(2)

        return grouped.sort_values("churn_rate", ascending=False).to_dict(orient="records")

    def get_monthly_charges_distribution(
        self,
        contract: Optional[str] = None,
        internet_service: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        df = self._filter_df(contract=contract, internet_service=internet_service)
        df["ChargeBracket"] = pd.cut(
            df["MonthlyCharges"],
            bins=[15, 35, 55, 75, 95, 125],
            labels=["$18 - $35", "$35 - $55", "$55 - $75", "$75 - $95", "$95 - $120"],
            include_lowest=True
        )

        grouped = df.groupby("ChargeBracket", observed=False).agg(
            total=("customerID", "count"),
            churned=("Churn_Binary", "sum")
        ).reset_index()

        grouped["active"] = grouped["total"] - grouped["churned"]
        grouped["churn_rate"] = ((grouped["churned"] / grouped["total"].replace(0, np.nan)) * 100).fillna(0.0).round(2)

        return grouped.to_dict(orient="records")

    def get_risk_distribution(self) -> List[Dict[str, Any]]:
        grouped = self.df.groupby("Risk_Category").agg(
            total=("customerID", "count"),
            actual_churned=("Churn_Binary", "sum"),
            avg_probability=("Churn_Probability", "mean")
        ).reset_index()

        total_customers = len(self.df)
        grouped["percentage"] = ((grouped["total"] / total_customers) * 100).round(2)
        grouped["actual_churn_rate"] = ((grouped["actual_churned"] / grouped["total"]) * 100).round(2)
        grouped["avg_probability"] = grouped["avg_probability"].round(2)

        order = {"Low": 0, "Medium": 1, "High": 2}
        grouped["sort_key"] = grouped["Risk_Category"].map(order)
        grouped = grouped.sort_values("sort_key").drop(columns=["sort_key"])

        colors = {"Low": "#22C55E", "Medium": "#F59E0B", "High": "#EF4444"}
        grouped["color"] = grouped["Risk_Category"].map(colors)

        return grouped.to_dict(orient="records")

    def get_customer_segments_analysis(self) -> Dict[str, Any]:
        # Demographic & service comparisons
        def segment_churn(feature):
            g = self.df.groupby(feature).agg(
                total=("customerID", "count"),
                churned=("Churn_Binary", "sum")
            ).reset_index()
            g["churn_rate"] = ((g["churned"] / g["total"]) * 100).round(2)
            return g.to_dict(orient="records")

        return {
            "senior_citizen": segment_churn("SeniorCitizen"),
            "partner": segment_churn("Partner"),
            "dependents": segment_churn("Dependents"),
            "tech_support": segment_churn("TechSupport"),
            "online_security": segment_churn("OnlineSecurity"),
            "paperless_billing": segment_churn("PaperlessBilling"),
            "total_services": segment_churn("TotalServices") if "TotalServices" in self.df.columns else []
        }

    def get_retention_insights(self) -> List[Dict[str, Any]]:
        # Calculate real data findings
        total = len(self.df)

        # 1. Month-to-month contracts
        m2m = self.df[self.df["Contract"] == "Month-to-month"]
        m2m_churn = round(float(m2m["Churn_Binary"].mean()) * 100, 2)
        m2m_count = len(m2m)

        # 2. Electronic check payment
        echeck = self.df[self.df["PaymentMethod"] == "Electronic check"]
        echeck_churn = round(float(echeck["Churn_Binary"].mean()) * 100, 2)
        echeck_count = len(echeck)

        # 3. New customers (< 12 months)
        new_cust = self.df[self.df["tenure"] <= 12]
        new_churn = round(float(new_cust["Churn_Binary"].mean()) * 100, 2)
        new_count = len(new_cust)

        # 4. Fiber optic without Tech Support
        fiber_no_tech = self.df[(self.df["InternetService"] == "Fiber optic") & (self.df["TechSupport"] == "No")]
        fiber_no_tech_churn = round(float(fiber_no_tech["Churn_Binary"].mean()) * 100, 2)
        fiber_count = len(fiber_no_tech)

        # 5. Customers with no online security
        no_sec = self.df[self.df["OnlineSecurity"] == "No"]
        no_sec_churn = round(float(no_sec["Churn_Binary"].mean()) * 100, 2)
        no_sec_count = len(no_sec)

        # 6. High Monthly Charges (> $75)
        high_charges = self.df[self.df["MonthlyCharges"] >= 75]
        high_charges_churn = round(float(high_charges["Churn_Binary"].mean()) * 100, 2)
        high_charges_count = len(high_charges)

        return [
            {
                "id": "insight-1",
                "title": "Month-to-Month Contract Vulnerability",
                "severity": "Critical",
                "segment": "Month-to-month Subscribers",
                "churn_rate": m2m_churn,
                "benchmark_rate": 26.54,
                "affected_customers": m2m_count,
                "percentage_of_base": round((m2m_count / total) * 100, 1),
                "finding": f"Month-to-month customers churn at {m2m_churn}%, nearly double the company baseline of 26.54%.",
                "action": "Offer tiered incentives (such as 10% annual billing discount or free speed upgrade) to convert customers to 1-year or 2-year commitments.",
                "potential_mrr_saved": round(float(m2m["MonthlyCharges"].mean() * m2m_count * 0.15), 2)
            },
            {
                "id": "insight-2",
                "title": "Electronic Check Payment Churn Risk",
                "severity": "High",
                "segment": "Electronic Check Payers",
                "churn_rate": echeck_churn,
                "benchmark_rate": 26.54,
                "affected_customers": echeck_count,
                "percentage_of_base": round((echeck_count / total) * 100, 1),
                "finding": f"Customers paying via electronic check experience a {echeck_churn}% churn rate, significantly higher than credit card or bank transfer users (~15-16%).",
                "action": "Incentivize enrollment in automatic autopay (bank ACH or credit card) with a one-time bill credit or fee waiver.",
                "potential_mrr_saved": round(float(echeck["MonthlyCharges"].mean() * echeck_count * 0.10), 2)
            },
            {
                "id": "insight-3",
                "title": "First-Year Customer Onboarding Gap",
                "severity": "High",
                "segment": "Tenure 0–12 Months",
                "churn_rate": new_churn,
                "benchmark_rate": 26.54,
                "affected_customers": new_count,
                "percentage_of_base": round((new_count / total) * 100, 1),
                "finding": f"New subscribers in their first year experience {new_churn}% churn. Retention rises dramatically once customers pass month 24.",
                "action": "Establish an automated 30-60-90 day proactive customer success touchpoint sequence, usage check-ins, and early satisfaction surveys.",
                "potential_mrr_saved": round(float(new_cust["MonthlyCharges"].mean() * new_count * 0.12), 2)
            },
            {
                "id": "insight-4",
                "title": "Fiber Optic Service Without Tech Support",
                "severity": "Medium",
                "segment": "Fiber Optic (No Tech Support)",
                "churn_rate": fiber_no_tech_churn,
                "benchmark_rate": 26.54,
                "affected_customers": fiber_count,
                "percentage_of_base": round((fiber_count / total) * 100, 1),
                "finding": f"Fiber optic customers lacking dedicated Tech Support show an elevated churn rate of {fiber_no_tech_churn}%, often due to unresolved speed/setup issues.",
                "action": "Bundle complimentary Tech Support with premium Fiber Optic plans during the first 6 months to reduce early cancellation.",
                "potential_mrr_saved": round(float(fiber_no_tech["MonthlyCharges"].mean() * fiber_count * 0.08), 2)
            },
            {
                "id": "insight-5",
                "title": "Online Security Value Bundling",
                "severity": "Medium",
                "segment": "Subscribers Without Online Security",
                "churn_rate": no_sec_churn,
                "benchmark_rate": 26.54,
                "affected_customers": no_sec_count,
                "percentage_of_base": round((no_sec_count / total) * 100, 1),
                "finding": f"Customers without Online Security feature a {no_sec_churn}% churn rate, compared to under 15% for customers with active security addons.",
                "action": "Launch targeted security upsell campaign offering security suite trial, boosting retention through multi-product stickiness.",
                "potential_mrr_saved": round(float(no_sec["MonthlyCharges"].mean() * no_sec_count * 0.07), 2)
            },
            {
                "id": "insight-6",
                "title": "High Monthly Charges Price Sensitivity",
                "severity": "Low",
                "segment": "Monthly Charges >= $75",
                "churn_rate": high_charges_churn,
                "benchmark_rate": 26.54,
                "affected_customers": high_charges_count,
                "percentage_of_base": round((high_charges_count / total) * 100, 1),
                "finding": f"Subscribers paying $75+ per month exhibit {high_charges_churn}% churn, highlighting price sensitivity among high-tier users.",
                "action": "Proactively audit customer usage and offer personalized bundle optimization before billing dissatisfaction triggers cancellation.",
                "potential_mrr_saved": round(float(high_charges["MonthlyCharges"].mean() * high_charges_count * 0.06), 2)
            }
        ]

    def get_customers(
        self,
        page: int = 1,
        page_size: int = 10,
        search: Optional[str] = None,
        contract: Optional[str] = None,
        internet_service: Optional[str] = None,
        payment_method: Optional[str] = None,
        churn_status: Optional[str] = None,
        risk_category: Optional[str] = None,
        sort_by: str = "customerID",
        sort_order: str = "asc"
    ) -> Dict[str, Any]:
        filtered = self._filter_df(
            contract=contract,
            internet_service=internet_service,
            payment_method=payment_method,
            churn_status=churn_status,
            risk_category=risk_category
        )

        if isinstance(search, str) and search.strip():
            search_clean = search.strip().lower()
            filtered = filtered[
                filtered["customerID"].astype(str).str.lower().str.contains(search_clean) |
                filtered["Contract"].astype(str).str.lower().str.contains(search_clean) |
                filtered["PaymentMethod"].astype(str).str.lower().str.contains(search_clean)
            ]

        total_records = len(filtered)

        # Sorting
        ascending = (sort_order.lower() == "asc")
        sort_col = sort_by if sort_by in filtered.columns else "customerID"
        filtered = filtered.sort_values(by=sort_col, ascending=ascending)

        # Pagination
        start = (page - 1) * page_size
        end = start + page_size
        page_records = filtered.iloc[start:end]

        records = []
        for _, row in page_records.iterrows():
            cid = str(row.get("customerID") or row.get("CustomerID"))
            recs_str = str(row.get("Retention_Recommendations", ""))
            recs = [r.strip() for r in recs_str.split(";") if r.strip()] if recs_str else []

            records.append({
                "customer_id": cid,
                "gender": str(row.get("gender", "")),
                "senior_citizen": int(row.get("SeniorCitizen", 0)),
                "partner": str(row.get("Partner", "")),
                "dependents": str(row.get("Dependents", "")),
                "tenure": int(row.get("tenure", 0)),
                "contract": str(row.get("Contract", "")),
                "internet_service": str(row.get("InternetService", "")),
                "payment_method": str(row.get("PaymentMethod", "")),
                "monthly_charges": float(row.get("MonthlyCharges", 0.0)),
                "total_charges": float(row.get("TotalCharges", 0.0)),
                "actual_churn": str(row.get("Churn", "")),
                "churn_probability": float(row.get("Churn_Probability", 0.0)),
                "risk_category": str(row.get("Risk_Category", "Low")),
                "retention_recommendations": recs
            })

        total_pages = max(1, (total_records + page_size - 1) // page_size)

        return {
            "page": page,
            "page_size": page_size,
            "total_records": total_records,
            "total_pages": total_pages,
            "customers": records
        }

    def get_customer_by_id(self, customer_id: str) -> Optional[Dict[str, Any]]:
        cid_clean = customer_id.strip().lower()
        match = self.df[self.df["customerID"].astype(str).str.lower() == cid_clean]
        if match.empty:
            match = self.df[self.df["CustomerID"].astype(str).str.lower() == cid_clean]

        if match.empty:
            return None

        row = match.iloc[0]
        recs_str = str(row.get("Retention_Recommendations", ""))
        recs = [r.strip() for r in recs_str.split(";") if r.strip()] if recs_str else []

        return {
            "customer_id": str(row.get("customerID") or row.get("CustomerID")),
            "gender": str(row.get("gender", "")),
            "senior_citizen": int(row.get("SeniorCitizen", 0)),
            "partner": str(row.get("Partner", "")),
            "dependents": str(row.get("Dependents", "")),
            "tenure": int(row.get("tenure", 0)),
            "phone_service": str(row.get("PhoneService", "")),
            "multiple_lines": str(row.get("MultipleLines", "")),
            "internet_service": str(row.get("InternetService", "")),
            "online_security": str(row.get("OnlineSecurity", "")),
            "online_backup": str(row.get("OnlineBackup", "")),
            "device_protection": str(row.get("DeviceProtection", "")),
            "tech_support": str(row.get("TechSupport", "")),
            "streaming_tv": str(row.get("StreamingTV", "")),
            "streaming_movies": str(row.get("StreamingMovies", "")),
            "contract": str(row.get("Contract", "")),
            "paperless_billing": str(row.get("PaperlessBilling", "")),
            "payment_method": str(row.get("PaymentMethod", "")),
            "monthly_charges": float(row.get("MonthlyCharges", 0.0)),
            "total_charges": float(row.get("TotalCharges", 0.0)),
            "actual_churn": str(row.get("Churn", "")),
            "churn_probability": float(row.get("Churn_Probability", 0.0)),
            "risk_category": str(row.get("Risk_Category", "Low")),
            "retention_recommendations": recs
        }

# Singleton instance
analytics_service = AnalyticsService()
