import json
from typing import Any, Dict, List, Optional
import numpy as np
import pandas as pd

from backend.models.db_models import Dataset
from backend.services.dataset_service import dataset_service

class DynamicAnalyticsService:
    @staticmethod
    def _prepare_df(df: pd.DataFrame, mapping: Dict[str, Any]) -> tuple[pd.DataFrame, Optional[str]]:
        work = df.copy()
        churn_col = mapping.get("churn_target_col")
        pos_label = mapping.get("positive_label")

        # Clean numerical columns safely without dropping rows
        for col in mapping.get("numerical_cols", []):
            if col in work.columns:
                work[col] = pd.to_numeric(work[col].replace(r"^\s*$", np.nan, regex=True), errors="coerce")

        has_target = bool(churn_col and pos_label is not None and churn_col in work.columns)
        if has_target:
            work["_churn_binary"] = (
                work[churn_col].astype(str).str.strip() == str(pos_label).strip()
            ).astype(int)
            return work, "_churn_binary"
        return work, None

    def compute_full_analytics(self, dataset: Dataset) -> Dict[str, Any]:
        df = dataset_service.load_dataset_df(dataset)
        mapping = json.loads(dataset.mapping_json or "{}")
        warnings = json.loads(dataset.quality_warnings_json or "[]")
        work, target_col = self._prepare_df(df, mapping)

        total_rows = int(len(work))
        has_target = target_col is not None

        if has_target:
            churned_count = int(work[target_col].sum())
            retained_count = total_rows - churned_count
            churn_rate = round((churned_count / total_rows) * 100, 2) if total_rows > 0 else 0.0
            retention_rate = round(100.0 - churn_rate, 2) if total_rows > 0 else 0.0
        else:
            churned_count = 0
            retained_count = total_rows
            churn_rate = 0.0
            retention_rate = 0.0

        # Detect optional domain columns gracefully (never invent if missing)
        num_cols = [c for c in mapping.get("numerical_cols", []) if c in work.columns]
        cat_cols = [c for c in mapping.get("categorical_cols", []) if c in work.columns]

        avg_charge = None
        charge_col_name = None
        for c in num_cols:
            if any(k in c.lower() for k in ["monthlycharge", "monthly_charge", "monthly_fee", "mrr", "price", "charge", "revenue", "amount", "spend"]):
                val = work[c].mean()
                if pd.notna(val):
                    avg_charge = round(float(val), 2)
                    charge_col_name = c
                break

        avg_tenure = None
        tenure_col_name = None
        for c in num_cols:
            if any(k in c.lower() for k in ["tenure", "months", "duration", "age_months"]):
                val = work[c].mean()
                if pd.notna(val):
                    avg_tenure = round(float(val), 1)
                    tenure_col_name = c
                break

        kpis = {
            "total_customers": total_rows,
            "churned_customers": churned_count if has_target else None,
            "active_customers": retained_count if has_target else None,
            "churn_rate": churn_rate if has_target else None,
            "retention_rate": retention_rate if has_target else None,
            "missing_percentage": dataset.missing_percentage,
            "duplicate_count": dataset.duplicate_count,
            "avg_charge": avg_charge,
            "charge_col_name": charge_col_name,
            "avg_tenure": avg_tenure,
            "tenure_col_name": tenure_col_name,
            "has_churn_target": has_target,
        }

        churn_distribution = []
        if has_target and total_rows > 0:
            churn_distribution = [
                {
                    "name": mapping.get("negative_label") or "Retained",
                    "value": retained_count,
                    "percentage": retention_rate,
                },
                {
                    "name": mapping.get("positive_label") or "Churned",
                    "value": churned_count,
                    "percentage": churn_rate,
                },
            ]

        # Categorical breakdowns (columns with 2..15 unique values)
        categorical_analyses = []
        for col in cat_cols:
            nunique = work[col].nunique(dropna=True)
            if 2 <= nunique <= 15:
                grouped = work.groupby(col, dropna=False).agg(
                    total=(col, "size"),
                    **(
                        {"churned": (target_col, "sum")} if has_target else {}
                    )
                ).reset_index()
                grouped[col] = grouped[col].fillna("Missing").astype(str)
                rows_list = []
                for _, r in grouped.iterrows():
                    tot = int(r["total"])
                    item = {
                        "category": r[col],
                        "total": tot,
                        "share_pct": round((tot / total_rows) * 100, 2) if total_rows > 0 else 0.0,
                    }
                    if has_target:
                        ch = int(r["churned"])
                        ret = tot - ch
                        c_rate = round((ch / tot) * 100, 2) if tot > 0 else 0.0
                        item["churned"] = ch
                        item["retained"] = ret
                        item["churn_rate"] = c_rate
                        item["retention_rate"] = round(100.0 - c_rate, 2)
                    rows_list.append(item)

                if has_target:
                    rows_list.sort(key=lambda x: x["churn_rate"], reverse=True)
                else:
                    rows_list.sort(key=lambda x: x["total"], reverse=True)

                categorical_analyses.append({
                    "column": col,
                    "unique_count": int(nunique),
                    "categories": rows_list,
                })
            if len(categorical_analyses) >= 8:
                break

        # Numerical analyses (histograms, stats, churn vs retained comparison)
        numerical_analyses = []
        for col in num_cols[:6]:
            valid_series = work[col].dropna()
            if valid_series.empty:
                continue

            # Build histogram with up to 8 bins
            try:
                counts, bin_edges = np.histogram(valid_series, bins=min(8, max(3, valid_series.nunique())))
                histogram = []
                for i in range(len(counts)):
                    low = round(float(bin_edges[i]), 2)
                    high = round(float(bin_edges[i + 1]), 2)
                    label = f"{low}–{high}"
                    bin_item: Dict[str, Any] = {
                        "range": label,
                        "count": int(counts[i]),
                    }
                    if has_target:
                        if i == len(counts) - 1:
                            mask = (work[col] >= bin_edges[i]) & (work[col] <= bin_edges[i + 1])
                        else:
                            mask = (work[col] >= bin_edges[i]) & (work[col] < bin_edges[i + 1])
                        sub = work[mask]
                        ch_c = int(sub[target_col].sum()) if len(sub) > 0 else 0
                        bin_item["churned"] = ch_c
                        bin_item["retained"] = int(len(sub) - ch_c)
                        bin_item["churn_rate"] = round((ch_c / len(sub)) * 100, 2) if len(sub) > 0 else 0.0
                    histogram.append(bin_item)
            except Exception:
                histogram = []

            comparison = None
            if has_target:
                ch_vals = work.loc[work[target_col] == 1, col].dropna()
                ret_vals = work.loc[work[target_col] == 0, col].dropna()
                comparison = {
                    "churned_mean": round(float(ch_vals.mean()), 2) if not ch_vals.empty else None,
                    "churned_median": round(float(ch_vals.median()), 2) if not ch_vals.empty else None,
                    "retained_mean": round(float(ret_vals.mean()), 2) if not ret_vals.empty else None,
                    "retained_median": round(float(ret_vals.median()), 2) if not ret_vals.empty else None,
                }

            numerical_analyses.append({
                "column": col,
                "stats": {
                    "mean": round(float(valid_series.mean()), 2),
                    "median": round(float(valid_series.median()), 2),
                    "std": round(float(valid_series.std()), 2) if len(valid_series) > 1 else 0.0,
                    "min": round(float(valid_series.min()), 2),
                    "q25": round(float(valid_series.quantile(0.25)), 2),
                    "q75": round(float(valid_series.quantile(0.75)), 2),
                    "max": round(float(valid_series.max()), 2),
                },
                "comparison": comparison,
                "histogram": histogram,
            })

        # Correlation matrix (for numerical columns)
        correlation_matrix = []
        corr_cols = num_cols[:8]
        if len(corr_cols) >= 2:
            corr_df = work[corr_cols].corr().round(3).fillna(0.0)
            for c1 in corr_cols:
                for c2 in corr_cols:
                    correlation_matrix.append({
                        "x": c1,
                        "y": c2,
                        "value": float(corr_df.loc[c1, c2]),
                    })

        # Generate empirical insights
        insights = self._generate_dynamic_insights(
            total_rows=total_rows,
            churn_rate=churn_rate,
            has_target=has_target,
            categorical_analyses=categorical_analyses,
            numerical_analyses=numerical_analyses,
        )

        return {
            "dataset": {
                "id": dataset.id,
                "name": dataset.name,
                "original_filename": dataset.original_filename,
                "row_count": dataset.row_count,
                "column_count": dataset.column_count,
                "is_telco_compatible": dataset.is_telco_compatible,
                "mapping": mapping,
            },
            "kpis": kpis,
            "quality_warnings": warnings,
            "churn_distribution": churn_distribution,
            "categorical_analyses": categorical_analyses,
            "numerical_analyses": numerical_analyses,
            "correlation_columns": corr_cols,
            "correlation_matrix": correlation_matrix,
            "insights": insights,
        }

    def _generate_dynamic_insights(
        self,
        total_rows: int,
        churn_rate: float,
        has_target: bool,
        categorical_analyses: List[Dict[str, Any]],
        numerical_analyses: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        if not has_target or total_rows == 0:
            return [{
                "id": "exploratory-mode",
                "title": "Exploratory Profiling Active (No Churn Target Mapped)",
                "severity": "Info",
                "segment": "Full Dataset",
                "churn_rate": None,
                "affected_customers": total_rows,
                "finding": "No binary churn target column is currently mapped, so statistical distributions and data quality metrics are displayed without churn-rate comparisons.",
                "interpretation": "Churn associations require an explicit outcome column.",
                "action": "Use the Column Mapping panel in Dataset Studio to designate a churn target column if your dataset contains attrition labels.",
            }]

        insights: List[Dict[str, Any]] = []

        # Inspect top elevated-churn categorical segments (min 15 records to avoid noisy tiny groups)
        candidate_segments = []
        for cat in categorical_analyses:
            col = cat["column"]
            for item in cat["categories"]:
                if item["total"] >= max(10, int(total_rows * 0.02)) and item["churn_rate"] > churn_rate + 3.0:
                    candidate_segments.append((item["churn_rate"] - churn_rate, col, item))

        candidate_segments.sort(key=lambda x: x[0], reverse=True)
        for idx, (diff, col, item) in enumerate(candidate_segments[:4]):
            severity = "Critical" if item["churn_rate"] >= churn_rate * 1.5 else "High"
            insights.append({
                "id": f"cat-high-{idx}",
                "title": f"Elevated Attrition in {col}: {item['category']}",
                "severity": severity,
                "segment": f"{col} = {item['category']}",
                "churn_rate": item["churn_rate"],
                "benchmark_rate": churn_rate,
                "affected_customers": item["total"],
                "churned_count": item["churned"],
                "percentage_of_base": item["share_pct"],
                "finding": (
                    f"Records with {col} = '{item['category']}' ({item['total']:,} accounts, {item['share_pct']}% of base) "
                    f"show an observed churn rate of {item['churn_rate']}%, which is {round(diff, 1)} percentage points above the dataset average of {churn_rate}%."
                ),
                "interpretation": "Observed historical correlation between this segment and higher attrition; does not independently prove direct causation.",
                "action": f"Prioritize targeted retention diagnostics and tailored outreach for the '{item['category']}' segment under {col}.",
            })

        # Inspect protective low-churn segments
        protective_segments = []
        for cat in categorical_analyses:
            col = cat["column"]
            for item in cat["categories"]:
                if item["total"] >= max(15, int(total_rows * 0.03)) and item["churn_rate"] < churn_rate - 5.0:
                    protective_segments.append((churn_rate - item["churn_rate"], col, item))

        protective_segments.sort(key=lambda x: x[0], reverse=True)
        if protective_segments:
            diff, col, item = protective_segments[0]
            insights.append({
                "id": "cat-low-0",
                "title": f"Strong Retention Association in {col}: {item['category']}",
                "severity": "Low",
                "segment": f"{col} = {item['category']}",
                "churn_rate": item["churn_rate"],
                "benchmark_rate": churn_rate,
                "affected_customers": item["total"],
                "churned_count": item["churned"],
                "percentage_of_base": item["share_pct"],
                "finding": (
                    f"Accounts with {col} = '{item['category']}' ({item['total']:,} accounts) exhibit an observed churn rate of "
                    f"{item['churn_rate']}%, which is {round(diff, 1)} percentage points lower than the dataset baseline ({churn_rate}%)."
                ),
                "interpretation": "Customers in this category are strongly associated with longer retention.",
                "action": f"Evaluate incentives or onboarding workflows that encourage eligible customers toward '{item['category']}' where commercially appropriate.",
            })

        # Inspect numerical differences between churned vs retained
        for num in numerical_analyses:
            comp = num.get("comparison")
            if not comp or comp["churned_mean"] is None or comp["retained_mean"] is None:
                continue
            c_mean = comp["churned_mean"]
            r_mean = comp["retained_mean"]
            if r_mean != 0 and abs(c_mean - r_mean) / abs(r_mean) >= 0.15:
                direction = "higher" if c_mean > r_mean else "lower"
                insights.append({
                    "id": f"num-diff-{num['column']}",
                    "title": f"{num['column']} Differs Across Churned vs Retained Cohorts",
                    "severity": "Medium",
                    "segment": f"Numerical Driver: {num['column']}",
                    "churn_rate": churn_rate,
                    "benchmark_rate": churn_rate,
                    "affected_customers": total_rows,
                    "finding": (
                        f"Churned accounts show a {direction} average {num['column']} ({c_mean}) compared to retained accounts ({r_mean}). "
                        f"Median values are {comp['churned_median']} (churned) vs {comp['retained_median']} (retained)."
                    ),
                    "interpretation": f"Statistical difference observed in {num['column']} across outcome groups (correlation, not guaranteed causation).",
                    "action": f"Monitor accounts trending toward {num['column']} levels near {c_mean} for early-warning customer success reviews.",
                })
                if len(insights) >= 6:
                    break

        return insights

    def get_dataset_directory(
        self,
        dataset: Dataset,
        page: int = 1,
        page_size: int = 15,
        search: Optional[str] = None,
        churn_status: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Dict[str, Any]:
        df = dataset_service.load_dataset_df(dataset)
        mapping = json.loads(dataset.mapping_json or "{}")
        work, target_col = self._prepare_df(df, mapping)

        id_col = mapping.get("customer_id_col")
        churn_col = mapping.get("churn_target_col")
        pos_label = mapping.get("positive_label")
        neg_label = mapping.get("negative_label")

        filtered = work.copy()
        if churn_status and churn_status != "All" and target_col is not None:
            if churn_status.lower() in {"yes", "churned", "1"}:
                filtered = filtered[filtered[target_col] == 1]
            elif churn_status.lower() in {"no", "retained", "active", "0"}:
                filtered = filtered[filtered[target_col] == 0]

        if search and search.strip():
            q = search.strip().lower()
            search_cols = [id_col] if id_col and id_col in filtered.columns else list(filtered.columns[:4])
            mask = pd.Series(False, index=filtered.index)
            for sc in search_cols:
                if sc and sc in filtered.columns:
                    mask = mask | filtered[sc].astype(str).str.lower().str.contains(q, regex=False)
            filtered = filtered[mask]

        total_records = int(len(filtered))
        if sort_by and sort_by in filtered.columns:
            filtered = filtered.sort_values(by=sort_by, ascending=(sort_order.lower() == "asc"), na_position="last")

        start = (page - 1) * page_size
        page_df = filtered.iloc[start : start + page_size].copy()
        display_cols = [c for c in df.columns]
        page_df = page_df[display_cols].astype(object).where(pd.notnull(page_df[display_cols]), None)
        rows_out = page_df.to_dict(orient="records")
        for idx, r in enumerate(rows_out):
            if id_col and r.get(id_col) is not None and str(r.get(id_col)).strip() != "":
                r["_display_id"] = str(r[id_col])
            else:
                r["_display_id"] = f"ROW-{start + idx + 1}"

        total_pages = max(1, (total_records + page_size - 1) // page_size)
        return {
            "dataset_id": dataset.id,
            "dataset_name": dataset.name,
            "customer_id_col": id_col,
            "churn_target_col": churn_col if target_col is not None else None,
            "positive_label": pos_label if target_col is not None else None,
            "negative_label": neg_label if target_col is not None else None,
            "has_churn_target": target_col is not None,
            "columns": display_cols,
            "page": page,
            "page_size": page_size,
            "total_records": total_records,
            "total_pages": total_pages,
            "rows": rows_out,
            "has_model_predictions": False,
        }

dynamic_analytics_service = DynamicAnalyticsService()
