import json
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from backend.models.db_models import Dataset
from backend.services.dataset_service import dataset_service
from backend.services.dynamic_analytics_service import dynamic_analytics_service
from backend.services.model_service import model_service

# Retainly brand chart palette
CHART_COLORS = {
    "royal": "#3478F6",
    "navy": "#123B68",
    "gold": "#FFC928",
    "danger": "#DC2626",
    "success": "#16A34A",
    "slate": "#64748B",
}

MAX_CHART_POINTS = 20
MAX_LIST_ITEMS = 20


def _detect_domain_columns(mapping: Dict[str, Any], df: pd.DataFrame) -> Dict[str, Optional[str]]:
    num_cols = [c for c in mapping.get("numerical_cols", []) if c in df.columns]
    tenure_col = None
    for c in num_cols:
        cl = c.lower()
        if any(k in cl for k in ["tenure", "months_active", "tenure_months", "subscription_months", "duration"]):
            tenure_col = c
            break

    monthly_charge_col = None
    for c in num_cols:
        cl = c.lower()
        if any(k in cl for k in ["monthlycharge", "monthly_charge", "monthly_spend", "monthly_fee", "mrr", "price", "fee", "charge", "spend"]):
            monthly_charge_col = c
            break

    total_charge_col = None
    for c in num_cols:
        cl = c.lower()
        if c != monthly_charge_col and any(k in cl for k in ["totalcharge", "total_charge", "total_spend", "ltv", "lifetime", "total_revenue", "revenue"]):
            total_charge_col = c
            break

    return {
        "tenure_col": tenure_col,
        "monthly_charge_col": monthly_charge_col,
        "total_charge_col": total_charge_col,
    }


def _safe_float(val: Any, digits: int = 2) -> Optional[float]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    try:
        if pd.isna(val):
            return None
        return round(float(val), digits)
    except Exception:
        return None


class AssistantAnalyticsToolkit:
    """Controlled, read-only Pandas analytics tools scoped strictly to a user-owned Dataset."""

    def get_context_snapshot(self, dataset: Dataset) -> Dict[str, Any]:
        df = dataset_service.load_dataset_df(dataset)
        mapping = json.loads(dataset.mapping_json or "{}")
        domain_cols = _detect_domain_columns(mapping, df)
        has_target = bool(
            mapping.get("churn_target_col")
            and mapping.get("positive_label") is not None
            and mapping.get("churn_target_col") in df.columns
        )
        col_types = []
        num_set = set(mapping.get("numerical_cols", []))
        cat_set = set(mapping.get("categorical_cols", []))
        for col in df.columns:
            kind = "numerical" if col in num_set else ("categorical" if col in cat_set else "other")
            nunique = int(df[col].nunique(dropna=True))
            sample_vals = []
            if kind == "categorical" and nunique <= 12:
                sample_vals = [str(v) for v in df[col].dropna().unique()[:8]]
            col_types.append({
                "name": col,
                "type": kind,
                "unique_count": nunique,
                "sample_categories": sample_vals,
            })

        return {
            "dataset_id": dataset.id,
            "dataset_name": dataset.name,
            "row_count": int(len(df)),
            "column_count": int(len(df.columns)),
            "customer_id_col": mapping.get("customer_id_col"),
            "has_churn_target": has_target,
            "churn_target_col": mapping.get("churn_target_col") if has_target else None,
            "positive_label": mapping.get("positive_label") if has_target else None,
            "negative_label": mapping.get("negative_label") if has_target else None,
            "is_telco_compatible": bool(dataset.is_telco_compatible),
            "detected_tenure_col": domain_cols["tenure_col"],
            "detected_revenue_col": domain_cols["monthly_charge_col"] or domain_cols["total_charge_col"],
            "columns": col_types,
        }

    def get_tool_declarations(self, snapshot: Dict[str, Any]) -> List[Dict[str, Any]]:
        has_target = snapshot["has_churn_target"]
        has_revenue = bool(snapshot.get("detected_revenue_col"))
        has_tenure = bool(snapshot.get("detected_tenure_col"))
        is_compatible = bool(snapshot.get("is_telco_compatible"))

        col_names = [c["name"] for c in snapshot.get("columns", [])]
        col_hint = ", ".join(col_names[:25])

        tools: List[Dict[str, Any]] = [
            {
                "name": "get_dataset_summary",
                "description": "Get overall dataset schema, row/column counts, missing percentage, duplicates, quality warnings, mapped target, and model compatibility.",
                "parameters": {"type": "object", "properties": {}, "required": []},
            },
            {
                "name": "get_column_statistics",
                "description": f"Get statistical summary (mean, median, std, min, quartiles, max, missing count, or top categories) for a specific column. Available columns: {col_hint}",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "column": {"type": "string", "description": "Exact column name from dataset schema."},
                    },
                    "required": ["column"],
                },
            },
            {
                "name": "get_missing_value_summary",
                "description": "Inspect missing values per column and duplicate row counts in the dataset.",
                "parameters": {"type": "object", "properties": {}, "required": []},
            },
            {
                "name": "get_category_distribution",
                "description": f"Get customer count, percentage share, and (if churn label exists) churn rate per category for a categorical column. Available columns: {col_hint}",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "column": {"type": "string", "description": "Categorical column name."},
                        "limit": {"type": "integer", "description": "Maximum categories to return (default 15, max 20)."},
                    },
                    "required": ["column"],
                },
            },
            {
                "name": "get_correlation_analysis",
                "description": "Compute Pearson correlation coefficients between numerical columns (and with binary churn if churn target is mapped).",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "target_only": {"type": "boolean", "description": "If true and churn target exists, focus on correlations with churn."},
                    },
                    "required": [],
                },
            },
            {
                "name": "get_customer_counts",
                "description": (
                    "Count customers matching exact categorical filters and/or a numerical comparison condition "
                    "(e.g. tenure < 12, MonthlyCharges >= 70, Contract == 'Month-to-month'). Returns aggregate count, share %, and churn rate if target exists."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "filters": {
                            "type": "array",
                            "description": "Optional list of exact equality filters [{column, value}].",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "column": {"type": "string"},
                                    "value": {"type": "string"},
                                },
                                "required": ["column", "value"],
                            },
                        },
                        "threshold_column": {"type": "string", "description": "Optional numerical column for range comparison."},
                        "operator": {"type": "string", "enum": ["<", "<=", ">", ">=", "==", "!="], "description": "Comparison operator for threshold_column."},
                        "threshold_value": {"type": "number", "description": "Numeric threshold value."},
                    },
                    "required": [],
                },
            },
            {
                "name": "generate_chart_data",
                "description": (
                    "Generate a Recharts visualization payload backed by real dataset calculations. "
                    "Use when the user asks to show, chart, plot, or visualize a metric, distribution, or comparison."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "chart_type": {"type": "string", "enum": ["bar", "grouped_bar", "pie", "line", "histogram"]},
                        "x_column": {"type": "string", "description": "Column for x-axis or pie slices (e.g. Contract, Churn, MonthlyCharges, tenure)."},
                        "metric": {"type": "string", "enum": ["churn_rate", "count", "share_pct", "churn_vs_retained"], "description": "Metric to visualize."},
                        "title": {"type": "string", "description": "Short clear chart title."},
                        "bins": {"type": "integer", "description": "Number of bins for histogram (default 8)."},
                    },
                    "required": ["chart_type", "x_column"],
                },
            },
            {
                "name": "get_business_insights",
                "description": "Retrieve top verified empirical insights, elevated-churn segments, numerical drivers, and retention suggestions from the dataset.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "limit": {"type": "integer", "description": "Max insights to return (default 6)."},
                    },
                    "required": [],
                },
            },
        ]

        if has_target:
            tools.extend([
                {
                    "name": "get_churn_rate",
                    "description": "Get overall dataset churn rate, retention rate, total customers, churned count, and retained count.",
                    "parameters": {"type": "object", "properties": {}, "required": []},
                },
                {
                    "name": "get_churn_by_segment",
                    "description": f"Compare churn rates, churned counts, and retained counts across segments of a column (categorical or binary like SeniorCitizen, Contract, PaymentMethod). Available columns: {col_hint}",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "column": {"type": "string", "description": "Column name to segment by."},
                            "sort_by": {"type": "string", "enum": ["churn_rate", "total", "churned"]},
                            "limit": {"type": "integer"},
                        },
                        "required": ["column"],
                    },
                },
                {
                    "name": "get_numerical_comparison",
                    "description": "Compare a numerical column (mean, median, quartiles, histogram) between churned vs retained customer groups.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "column": {"type": "string", "description": "Numerical column name."},
                        },
                        "required": ["column"],
                    },
                },
                {
                    "name": "get_high_risk_segments",
                    "description": "Find top customer segments across all categorical columns with the highest observed churn rate.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "min_customers": {"type": "integer", "description": "Minimum segment size (default 15)."},
                            "top_n": {"type": "integer", "description": "Number of top segments to return (default 5)."},
                        },
                        "required": [],
                    },
                },
            ])

        if has_tenure:
            tools.append({
                "name": "get_tenure_analysis",
                "description": f"Analyze customer distribution and churn rate across tenure cohorts using column '{snapshot['detected_tenure_col']}'.",
                "parameters": {"type": "object", "properties": {}, "required": []},
            })

        if has_revenue:
            tools.append({
                "name": "get_revenue_summary",
                "description": "Calculate revenue / monthly charge / MRR metrics, average spending overall, and MRR by churned vs retained status (if churn target exists).",
                "parameters": {"type": "object", "properties": {}, "required": []},
            })

        if is_compatible:
            tools.append({
                "name": "get_model_prediction_summary",
                "description": (
                    "Get ML model evaluation metrics (when churn target exists) and aggregate predicted churn risk tiers "
                    "(High/Medium/Low probability counts) using the trained Gradient Boosting model. Only valid for Telco-compatible schemas."
                ),
                "parameters": {"type": "object", "properties": {}, "required": []},
            })

        return tools

    def execute_tool(
        self,
        tool_name: str,
        arguments: Dict[str, Any],
        db: Session,
        dataset: Dataset,
    ) -> Tuple[Dict[str, Any], Optional[Dict[str, Any]]]:
        """
        Execute a whitelisted analytics tool against `dataset`.
        Returns (tool_result_dict, optional_chart_spec_dict).
        """
        df = dataset_service.load_dataset_df(dataset)
        mapping = json.loads(dataset.mapping_json or "{}")
        work, target_col = dynamic_analytics_service._prepare_df(df, mapping)
        has_target = target_col is not None
        args = arguments or {}

        if tool_name == "get_dataset_summary":
            return self._tool_dataset_summary(df, dataset, mapping, has_target), None

        if tool_name == "get_column_statistics":
            return self._tool_column_statistics(work, mapping, target_col, args.get("column")), None

        if tool_name == "get_missing_value_summary":
            return self._tool_missing_summary(df, dataset), None

        if tool_name == "get_category_distribution":
            return self._tool_category_distribution(
                work, target_col, args.get("column"), int(args.get("limit", 15))
            ), None

        if tool_name == "get_churn_rate":
            return self._tool_churn_rate(work, target_col, mapping), None

        if tool_name == "get_churn_by_segment":
            return self._tool_churn_by_segment(
                work,
                target_col,
                args.get("column"),
                str(args.get("sort_by", "churn_rate")),
                int(args.get("limit", 15)),
            ), None

        if tool_name == "get_numerical_comparison":
            return self._tool_numerical_comparison(work, mapping, target_col, args.get("column")), None

        if tool_name == "get_correlation_analysis":
            return self._tool_correlation_analysis(work, mapping, target_col, bool(args.get("target_only", False))), None

        if tool_name == "get_customer_counts":
            return self._tool_customer_counts(
                work,
                target_col,
                args.get("filters") or [],
                args.get("threshold_column"),
                args.get("operator"),
                args.get("threshold_value"),
            ), None

        if tool_name == "get_tenure_analysis":
            return self._tool_tenure_analysis(work, mapping, target_col), None

        if tool_name == "get_revenue_summary":
            return self._tool_revenue_summary(work, mapping, target_col), None

        if tool_name == "get_high_risk_segments":
            return self._tool_high_risk_segments(
                work,
                mapping,
                target_col,
                int(args.get("min_customers", 15)),
                int(args.get("top_n", 5)),
            ), None

        if tool_name == "generate_chart_data":
            res, chart = self._tool_generate_chart_data(
                work=work,
                mapping=mapping,
                target_col=target_col,
                chart_type=str(args.get("chart_type", "bar")),
                x_column=args.get("x_column"),
                metric=str(args.get("metric", "churn_rate" if has_target else "count")),
                title=args.get("title"),
                bins=int(args.get("bins", 8)),
            )
            return res, chart

        if tool_name == "get_business_insights":
            analytics = dynamic_analytics_service.compute_full_analytics(dataset)
            limit = max(1, min(10, int(args.get("limit", 6))))
            return {
                "dataset_name": dataset.name,
                "has_churn_target": has_target,
                "insights": analytics.get("insights", [])[:limit],
            }, None

        if tool_name == "get_model_prediction_summary":
            return self._tool_model_prediction_summary(db, dataset, df, has_target), None

        return {"error": f"Unsupported analytics tool '{tool_name}'."}, None

    # ------------------------------------------------------------------
    # Individual controlled tool implementations
    # ------------------------------------------------------------------

    def _resolve_column(self, df: pd.DataFrame, col_name: Optional[str]) -> Optional[str]:
        if not col_name:
            return None
        if col_name in df.columns:
            return col_name
        lower_map = {c.lower(): c for c in df.columns}
        return lower_map.get(str(col_name).strip().lower())

    def _tool_dataset_summary(
        self,
        df: pd.DataFrame,
        dataset: Dataset,
        mapping: Dict[str, Any],
        has_target: bool,
    ) -> Dict[str, Any]:
        warnings = json.loads(dataset.quality_warnings_json or "[]")
        return {
            "dataset_name": dataset.name,
            "original_filename": dataset.original_filename,
            "row_count": int(len(df)),
            "column_count": int(len(df.columns)),
            "missing_percentage": dataset.missing_percentage,
            "duplicate_count": dataset.duplicate_count,
            "customer_id_col": mapping.get("customer_id_col"),
            "has_churn_target": has_target,
            "churn_target_col": mapping.get("churn_target_col") if has_target else None,
            "positive_label": mapping.get("positive_label") if has_target else None,
            "negative_label": mapping.get("negative_label") if has_target else None,
            "numerical_cols": mapping.get("numerical_cols", []),
            "categorical_cols": mapping.get("categorical_cols", []),
            "date_col": mapping.get("date_col"),
            "is_telco_compatible": bool(dataset.is_telco_compatible),
            "quality_warnings": warnings[:6],
        }

    def _tool_column_statistics(
        self,
        work: pd.DataFrame,
        mapping: Dict[str, Any],
        target_col: Optional[str],
        col_name: Optional[str],
    ) -> Dict[str, Any]:
        col = self._resolve_column(work, col_name)
        if not col:
            return {"error": f"Column '{col_name}' does not exist in this dataset.", "available_columns": list(work.columns)}

        missing_count = int(work[col].isna().sum())
        total = int(len(work))
        is_num = col in mapping.get("numerical_cols", []) or pd.api.types.is_numeric_dtype(work[col])

        if is_num:
            series = pd.to_numeric(work[col], errors="coerce").dropna()
            if not series.empty:
                out: Dict[str, Any] = {
                    "column": col,
                    "type": "numerical",
                    "valid_count": int(len(series)),
                    "missing_count": missing_count,
                    "unique_count": int(series.nunique()),
                    "stats": {
                        "mean": _safe_float(series.mean()),
                        "median": _safe_float(series.median()),
                        "std": _safe_float(series.std()) if len(series) > 1 else 0.0,
                        "min": _safe_float(series.min()),
                        "q25": _safe_float(series.quantile(0.25)),
                        "q75": _safe_float(series.quantile(0.75)),
                        "max": _safe_float(series.max()),
                    },
                }
                if target_col is not None and col != target_col:
                    ch = pd.to_numeric(work.loc[work[target_col] == 1, col], errors="coerce").dropna()
                    ret = pd.to_numeric(work.loc[work[target_col] == 0, col], errors="coerce").dropna()
                    out["by_churn_status"] = {
                        "churned_mean": _safe_float(ch.mean()),
                        "churned_median": _safe_float(ch.median()),
                        "retained_mean": _safe_float(ret.mean()),
                        "retained_median": _safe_float(ret.median()),
                    }
                return out

        vc = work[col].fillna("Missing").astype(str).value_counts().head(10)
        return {
            "column": col,
            "type": "categorical",
            "total_rows": total,
            "missing_count": missing_count,
            "unique_count": int(work[col].nunique(dropna=True)),
            "top_values": [
                {"value": str(k), "count": int(v), "share_pct": round((int(v) / total) * 100, 2) if total else 0.0}
                for k, v in vc.items()
            ],
        }

    def _tool_missing_summary(self, df: pd.DataFrame, dataset: Dataset) -> Dict[str, Any]:
        total = int(len(df))
        cols_missing = []
        for col in df.columns:
            null_c = int(df[col].isna().sum())
            if df[col].dtype == object:
                blank_c = int((df[col].astype(str).str.strip() == "").sum())
                # avoid double counting true NaNs converted to "nan"
                null_c = int((df[col].isna() | (df[col].astype(str).str.strip() == "")).sum())
            if null_c > 0:
                cols_missing.append({
                    "column": col,
                    "missing_count": null_c,
                    "missing_pct": round((null_c / total) * 100, 2) if total else 0.0,
                })
        cols_missing.sort(key=lambda x: x["missing_count"], reverse=True)
        return {
            "dataset_name": dataset.name,
            "total_rows": total,
            "overall_missing_percentage": dataset.missing_percentage,
            "duplicate_rows": dataset.duplicate_count,
            "columns_with_missing_values": cols_missing[:MAX_LIST_ITEMS],
        }

    def _tool_category_distribution(
        self,
        work: pd.DataFrame,
        target_col: Optional[str],
        col_name: Optional[str],
        limit: int,
    ) -> Dict[str, Any]:
        col = self._resolve_column(work, col_name)
        if not col:
            return {"error": f"Column '{col_name}' does not exist.", "available_columns": list(work.columns)}
        limit = max(1, min(MAX_LIST_ITEMS, limit))
        total_rows = int(len(work))
        has_target = target_col is not None

        temp = work.copy()
        temp[col] = temp[col].fillna("Missing").astype(str)
        agg_kwargs: Dict[str, Tuple[str, str]] = {"total": (col, "size")}
        if has_target:
            agg_kwargs["churned"] = (target_col, "sum")
        grouped = temp.groupby(col, dropna=False).agg(**agg_kwargs).reset_index()

        rows = []
        for _, r in grouped.iterrows():
            tot = int(r["total"])
            item: Dict[str, Any] = {
                "category": str(r[col]),
                "count": tot,
                "share_pct": round((tot / total_rows) * 100, 2) if total_rows else 0.0,
            }
            if has_target:
                ch = int(r["churned"])
                ret = tot - ch
                cr = round((ch / tot) * 100, 2) if tot else 0.0
                item["churned"] = ch
                item["retained"] = ret
                item["churn_rate"] = cr
                item["retention_rate"] = round(100.0 - cr, 2)
            rows.append(item)

        rows.sort(key=lambda x: x["count"], reverse=True)
        return {
            "column": col,
            "unique_categories": int(len(rows)),
            "has_churn_target": has_target,
            "categories": rows[:limit],
        }

    def _tool_churn_rate(
        self,
        work: pd.DataFrame,
        target_col: Optional[str],
        mapping: Dict[str, Any],
    ) -> Dict[str, Any]:
        if target_col is None:
            return {
                "available": False,
                "message": "No binary churn target column is mapped for this dataset, so churn rate cannot be calculated.",
            }
        total = int(len(work))
        churned = int(work[target_col].sum())
        retained = total - churned
        churn_rate = round((churned / total) * 100, 2) if total > 0 else 0.0
        return {
            "available": True,
            "target_column": mapping.get("churn_target_col"),
            "positive_label": mapping.get("positive_label"),
            "negative_label": mapping.get("negative_label"),
            "total_customers": total,
            "churned_customers": churned,
            "retained_customers": retained,
            "churn_rate_pct": churn_rate,
            "retention_rate_pct": round(100.0 - churn_rate, 2) if total > 0 else 0.0,
        }

    def _tool_churn_by_segment(
        self,
        work: pd.DataFrame,
        target_col: Optional[str],
        col_name: Optional[str],
        sort_by: str,
        limit: int,
    ) -> Dict[str, Any]:
        if target_col is None:
            return {"available": False, "message": "No churn target column is mapped for this dataset."}
        col = self._resolve_column(work, col_name)
        if not col:
            return {"error": f"Column '{col_name}' does not exist.", "available_columns": list(work.columns)}
        limit = max(1, min(MAX_LIST_ITEMS, limit))
        total_rows = int(len(work))
        overall_rate = round((float(work[target_col].sum()) / total_rows) * 100, 2) if total_rows else 0.0

        temp = work.copy()
        temp[col] = temp[col].fillna("Missing").astype(str)
        grouped = temp.groupby(col, dropna=False).agg(
            total=(col, "size"),
            churned=(target_col, "sum"),
        ).reset_index()

        segments = []
        for _, r in grouped.iterrows():
            tot = int(r["total"])
            ch = int(r["churned"])
            ret = tot - ch
            cr = round((ch / tot) * 100, 2) if tot else 0.0
            segments.append({
                "segment": str(r[col]),
                "total": tot,
                "churned": ch,
                "retained": ret,
                "churn_rate": cr,
                "retention_rate": round(100.0 - cr, 2),
                "share_pct": round((tot / total_rows) * 100, 2) if total_rows else 0.0,
            })

        sort_key = sort_by if sort_by in {"churn_rate", "total", "churned"} else "churn_rate"
        segments.sort(key=lambda x: x[sort_key], reverse=True)
        return {
            "column": col,
            "overall_churn_rate": overall_rate,
            "highest_churn_segment": segments[0] if segments else None,
            "lowest_churn_segment": min(segments, key=lambda x: x["churn_rate"]) if segments else None,
            "segments": segments[:limit],
        }

    def _tool_numerical_comparison(
        self,
        work: pd.DataFrame,
        mapping: Dict[str, Any],
        target_col: Optional[str],
        col_name: Optional[str],
    ) -> Dict[str, Any]:
        if target_col is None:
            return {"available": False, "message": "No churn target column is mapped for churned vs retained comparison."}
        col = self._resolve_column(work, col_name)
        if not col:
            return {"error": f"Column '{col_name}' does not exist.", "available_columns": list(work.columns)}
        series = pd.to_numeric(work[col], errors="coerce")
        if series.dropna().empty:
            return {"error": f"Column '{col}' contains no valid numerical values."}

        ch = series[work[target_col] == 1].dropna()
        ret = series[work[target_col] == 0].dropna()
        return {
            "column": col,
            "overall_mean": _safe_float(series.mean()),
            "overall_median": _safe_float(series.median()),
            "churned": {
                "count": int(len(ch)),
                "mean": _safe_float(ch.mean()),
                "median": _safe_float(ch.median()),
                "q25": _safe_float(ch.quantile(0.25)) if not ch.empty else None,
                "q75": _safe_float(ch.quantile(0.75)) if not ch.empty else None,
            },
            "retained": {
                "count": int(len(ret)),
                "mean": _safe_float(ret.mean()),
                "median": _safe_float(ret.median()),
                "q25": _safe_float(ret.quantile(0.25)) if not ret.empty else None,
                "q75": _safe_float(ret.quantile(0.75)) if not ret.empty else None,
            },
        }

    def _tool_correlation_analysis(
        self,
        work: pd.DataFrame,
        mapping: Dict[str, Any],
        target_col: Optional[str],
        target_only: bool,
    ) -> Dict[str, Any]:
        num_cols = [c for c in mapping.get("numerical_cols", []) if c in work.columns][:10]
        if target_col is not None:
            cols = [c for c in num_cols if c != target_col] + [target_col]
        else:
            cols = num_cols
        if len(cols) < 2:
            return {"available": False, "message": "At least two numerical columns are needed for correlation analysis."}

        corr_df = work[cols].apply(pd.to_numeric, errors="coerce").corr().round(3)
        pairs = []
        if target_col is not None and target_col in corr_df.columns:
            for c in cols:
                if c == target_col:
                    continue
                val = _safe_float(corr_df.loc[c, target_col], 3)
                if val is not None:
                    pairs.append({"feature": c, "correlation_with_churn": val})
            pairs.sort(key=lambda x: abs(x["correlation_with_churn"]), reverse=True)

        matrix = []
        if not target_only:
            base_cols = [c for c in cols if c != target_col][:6]
            for i, c1 in enumerate(base_cols):
                for c2 in base_cols[i + 1:]:
                    v = _safe_float(corr_df.loc[c1, c2], 3)
                    if v is not None:
                        matrix.append({"col_a": c1, "col_b": c2, "correlation": v})
            matrix.sort(key=lambda x: abs(x["correlation"]), reverse=True)

        return {
            "available": True,
            "note": "Correlation measures linear association, not causation.",
            "churn_correlations": pairs,
            "feature_pair_correlations": matrix[:12],
        }

    def _tool_customer_counts(
        self,
        work: pd.DataFrame,
        target_col: Optional[str],
        filters: List[Dict[str, Any]],
        threshold_column: Optional[str],
        operator: Optional[str],
        threshold_value: Optional[float],
    ) -> Dict[str, Any]:
        mask = pd.Series(True, index=work.index)
        applied_filters: List[str] = []

        for f in filters[:6]:
            col = self._resolve_column(work, f.get("column"))
            if not col:
                return {"error": f"Filter column '{f.get('column')}' not found.", "available_columns": list(work.columns)}
            val = str(f.get("value", "")).strip()
            mask = mask & (work[col].astype(str).str.strip().str.lower() == val.lower())
            applied_filters.append(f"{col} == '{val}'")

        if threshold_column:
            t_col = self._resolve_column(work, threshold_column)
            if not t_col:
                return {"error": f"Threshold column '{threshold_column}' not found.", "available_columns": list(work.columns)}
            if operator not in {"<", "<=", ">", ">=", "==", "!="} or threshold_value is None:
                return {"error": "Valid operator (<, <=, >, >=, ==, !=) and numeric threshold_value are required."}
            num_series = pd.to_numeric(work[t_col], errors="coerce")
            tv = float(threshold_value)
            if operator == "<":
                mask = mask & (num_series < tv)
            elif operator == "<=":
                mask = mask & (num_series <= tv)
            elif operator == ">":
                mask = mask & (num_series > tv)
            elif operator == ">=":
                mask = mask & (num_series >= tv)
            elif operator == "==":
                mask = mask & (num_series == tv)
            elif operator == "!=":
                mask = mask & (num_series != tv)
            applied_filters.append(f"{t_col} {operator} {threshold_value}")

        total_base = int(len(work))
        sub = work[mask]
        count = int(len(sub))
        out: Dict[str, Any] = {
            "applied_filters": applied_filters or ["None (Full Dataset)"],
            "matching_customers": count,
            "total_customers": total_base,
            "share_of_total_pct": round((count / total_base) * 100, 2) if total_base else 0.0,
        }
        if target_col is not None and count > 0:
            ch = int(sub[target_col].sum())
            out["churned_in_subset"] = ch
            out["retained_in_subset"] = count - ch
            out["subset_churn_rate_pct"] = round((ch / count) * 100, 2)
        return out

    def _tool_tenure_analysis(
        self,
        work: pd.DataFrame,
        mapping: Dict[str, Any],
        target_col: Optional[str],
    ) -> Dict[str, Any]:
        domain_cols = _detect_domain_columns(mapping, work)
        t_col = domain_cols["tenure_col"]
        if not t_col:
            return {"available": False, "message": "No tenure column detected in this dataset."}

        series = pd.to_numeric(work[t_col], errors="coerce")
        valid_mask = series.notna()
        sub = work[valid_mask].copy()
        if sub.empty:
            return {"available": False, "message": f"Column '{t_col}' has no valid numeric values."}

        max_val = float(series.max())
        if max_val <= 100 and "month" in t_col.lower() or "tenure" in t_col.lower():
            bins = [-0.01, 12, 24, 48, 60, max(72.0, max_val + 1)]
            labels = ["0-12", "13-24", "25-48", "49-60", "61+"]
            sub["_tenure_cohort"] = pd.cut(series[valid_mask], bins=bins, labels=labels)
        else:
            sub["_tenure_cohort"] = pd.qcut(series[valid_mask], q=min(5, sub[t_col].nunique()), duplicates="drop").astype(str)

        agg_kwargs: Dict[str, Tuple[str, str]] = {"total": (t_col, "size")}
        if target_col is not None:
            agg_kwargs["churned"] = (target_col, "sum")
        grouped = sub.groupby("_tenure_cohort", observed=False).agg(**agg_kwargs).reset_index()

        cohorts = []
        total_rows = int(len(sub))
        for _, r in grouped.iterrows():
            tot = int(r["total"])
            if tot == 0:
                continue
            item: Dict[str, Any] = {
                "cohort": str(r["_tenure_cohort"]),
                "total": tot,
                "share_pct": round((tot / total_rows) * 100, 2) if total_rows else 0.0,
            }
            if target_col is not None:
                ch = int(r["churned"])
                item["churned"] = ch
                item["retained"] = tot - ch
                item["churn_rate"] = round((ch / tot) * 100, 2)
            cohorts.append(item)

        return {
            "available": True,
            "tenure_column": t_col,
            "average_tenure": _safe_float(series.mean(), 1),
            "median_tenure": _safe_float(series.median(), 1),
            "cohorts": cohorts,
        }

    def _tool_revenue_summary(
        self,
        work: pd.DataFrame,
        mapping: Dict[str, Any],
        target_col: Optional[str],
    ) -> Dict[str, Any]:
        domain_cols = _detect_domain_columns(mapping, work)
        m_col = domain_cols["monthly_charge_col"]
        tot_col = domain_cols["total_charge_col"]
        if not m_col and not tot_col:
            return {"available": False, "message": "No revenue or billing charge column detected in this dataset."}

        out: Dict[str, Any] = {"available": True}
        if m_col:
            s = pd.to_numeric(work[m_col], errors="coerce").dropna()
            out["monthly_column"] = m_col
            out["total_monthly_revenue"] = _safe_float(s.sum())
            out["average_monthly_charge"] = _safe_float(s.mean())
            out["median_monthly_charge"] = _safe_float(s.median())
            if target_col is not None:
                ch_s = pd.to_numeric(work.loc[work[target_col] == 1, m_col], errors="coerce").dropna()
                ret_s = pd.to_numeric(work.loc[work[target_col] == 0, m_col], errors="coerce").dropna()
                out["churned_avg_monthly_charge"] = _safe_float(ch_s.mean())
                out["retained_avg_monthly_charge"] = _safe_float(ret_s.mean())
                out["churned_monthly_revenue"] = _safe_float(ch_s.sum())
                out["retained_monthly_revenue"] = _safe_float(ret_s.sum())
        if tot_col:
            ts = pd.to_numeric(work[tot_col], errors="coerce").dropna()
            out["total_revenue_column"] = tot_col
            out["cumulative_revenue"] = _safe_float(ts.sum())
            out["average_total_charge"] = _safe_float(ts.mean())
        return out

    def _tool_high_risk_segments(
        self,
        work: pd.DataFrame,
        mapping: Dict[str, Any],
        target_col: Optional[str],
        min_customers: int,
        top_n: int,
    ) -> Dict[str, Any]:
        if target_col is None:
            return {"available": False, "message": "No churn target column is mapped to evaluate observed high-churn segments."}
        total_rows = int(len(work))
        baseline = round((float(work[target_col].sum()) / total_rows) * 100, 2) if total_rows else 0.0
        min_size = max(1, min_customers)
        top_n = max(1, min(10, top_n))

        candidates = []
        for col in mapping.get("categorical_cols", []):
            if col not in work.columns or work[col].nunique(dropna=True) > 15:
                continue
            temp = work.copy()
            temp[col] = temp[col].fillna("Missing").astype(str)
            grouped = temp.groupby(col).agg(total=(col, "size"), churned=(target_col, "sum")).reset_index()
            for _, r in grouped.iterrows():
                tot = int(r["total"])
                if tot < min_size:
                    continue
                ch = int(r["churned"])
                cr = round((ch / tot) * 100, 2)
                candidates.append({
                    "column": col,
                    "category": str(r[col]),
                    "total_customers": tot,
                    "churned_customers": ch,
                    "churn_rate": cr,
                    "lift_vs_baseline_pct_pts": round(cr - baseline, 2),
                })
        candidates.sort(key=lambda x: (x["churn_rate"], x["churned_customers"]), reverse=True)
        return {
            "available": True,
            "baseline_churn_rate": baseline,
            "min_segment_size": min_size,
            "top_high_churn_segments": candidates[:top_n],
        }

    def _tool_generate_chart_data(
        self,
        work: pd.DataFrame,
        mapping: Dict[str, Any],
        target_col: Optional[str],
        chart_type: str,
        x_column: Optional[str],
        metric: str,
        title: Optional[str],
        bins: int,
    ) -> Tuple[Dict[str, Any], Optional[Dict[str, Any]]]:
        col = self._resolve_column(work, x_column)
        if not col:
            return {"error": f"Column '{x_column}' not found.", "available_columns": list(work.columns)}, None

        has_target = target_col is not None
        is_num = col in mapping.get("numerical_cols", []) or pd.api.types.is_numeric_dtype(work[col])

        # Histogram or numerical distribution
        if chart_type == "histogram" or (is_num and work[col].nunique(dropna=True) > 15):
            series = pd.to_numeric(work[col], errors="coerce").dropna()
            if series.empty:
                return {"error": f"Column '{col}' has no numeric values to plot."}, None
            n_bins = max(3, min(12, bins))
            counts, edges = np.histogram(series, bins=min(n_bins, max(3, int(series.nunique()))))
            rows = []
            for i in range(len(counts)):
                lo, hi = round(float(edges[i]), 1), round(float(edges[i + 1]), 1)
                label = f"{lo}-{hi}"
                item: Dict[str, Any] = {"label": label, "count": int(counts[i])}
                if has_target:
                    if i == len(counts) - 1:
                        m = (work[col] >= edges[i]) & (work[col] <= edges[i + 1])
                    else:
                        m = (work[col] >= edges[i]) & (work[col] < edges[i + 1])
                    sub = work[m]
                    ch = int(sub[target_col].sum()) if len(sub) else 0
                    item["churned"] = ch
                    item["retained"] = int(len(sub) - ch)
                    item["churn_rate"] = round((ch / len(sub)) * 100, 2) if len(sub) else 0.0
                rows.append(item)

            if metric == "churn_vs_retained" and has_target:
                series_spec = [
                    {"key": "churned", "label": "Churned", "color": CHART_COLORS["gold"], "unit": ""},
                    {"key": "retained", "label": "Retained", "color": CHART_COLORS["royal"], "unit": ""},
                ]
                eff_type = "grouped_bar"
            elif metric == "churn_rate" and has_target:
                series_spec = [{"key": "churn_rate", "label": "Churn Rate (%)", "color": CHART_COLORS["royal"], "unit": "%"}]
                eff_type = "line" if chart_type == "line" else "bar"
            else:
                series_spec = [{"key": "count", "label": "Customers", "color": CHART_COLORS["royal"], "unit": ""}]
                eff_type = "line" if chart_type == "line" else "bar"

            chart = {
                "title": title or f"Distribution of {col}",
                "subtitle": f"Computed across {len(series):,} valid records",
                "chart_type": eff_type,
                "x_key": "label",
                "series": series_spec,
                "data": rows,
            }
            return {"chart_generated": True, "title": chart["title"], "points": len(rows), "data": rows}, chart

        # Categorical / discrete chart
        total_rows = int(len(work))
        temp = work.copy()
        temp[col] = temp[col].fillna("Missing").astype(str)
        agg_kwargs: Dict[str, Tuple[str, str]] = {"count": (col, "size")}
        if has_target:
            agg_kwargs["churned"] = (target_col, "sum")
        grouped = temp.groupby(col, dropna=False).agg(**agg_kwargs).reset_index()

        rows = []
        for _, r in grouped.iterrows():
            cnt = int(r["count"])
            item = {
                "label": str(r[col]),
                "count": cnt,
                "share_pct": round((cnt / total_rows) * 100, 2) if total_rows else 0.0,
            }
            if has_target:
                ch = int(r["churned"])
                item["churned"] = ch
                item["retained"] = cnt - ch
                item["churn_rate"] = round((ch / cnt) * 100, 2) if cnt else 0.0
            rows.append(item)

        if has_target and metric == "churn_rate":
            rows.sort(key=lambda x: x["churn_rate"], reverse=True)
        else:
            rows.sort(key=lambda x: x["count"], reverse=True)
        rows = rows[:MAX_CHART_POINTS]

        if chart_type == "pie":
            pie_data = []
            for idx, r in enumerate(rows):
                palette = [CHART_COLORS["royal"], CHART_COLORS["gold"], CHART_COLORS["navy"], "#60A5FA", "#F59E0B", "#94A3B8"]
                pie_data.append({
                    "name": r["label"],
                    "value": r["count"],
                    "percentage": r["share_pct"],
                    "color": palette[idx % len(palette)],
                })
            chart = {
                "title": title or f"{col} Distribution",
                "subtitle": f"Share across {total_rows:,} records",
                "chart_type": "pie",
                "x_key": "name",
                "series": [{"key": "value", "label": "Customers", "color": CHART_COLORS["royal"], "unit": ""}],
                "data": pie_data,
            }
            return {"chart_generated": True, "title": chart["title"], "points": len(pie_data), "data": pie_data}, chart

        if has_target and (chart_type == "grouped_bar" or metric == "churn_vs_retained"):
            series_spec = [
                {"key": "churned", "label": "Churned", "color": CHART_COLORS["gold"], "unit": ""},
                {"key": "retained", "label": "Retained", "color": CHART_COLORS["royal"], "unit": ""},
            ]
            eff_type = "grouped_bar"
        elif has_target and metric == "churn_rate":
            series_spec = [{"key": "churn_rate", "label": "Churn Rate (%)", "color": CHART_COLORS["royal"], "unit": "%"}]
            eff_type = "line" if chart_type == "line" else "bar"
        else:
            series_spec = [{"key": "count", "label": "Customers", "color": CHART_COLORS["royal"], "unit": ""}]
            eff_type = "line" if chart_type == "line" else "bar"

        chart = {
            "title": title or (f"Churn Analysis by {col}" if has_target else f"{col} Breakdown"),
            "subtitle": f"Calculated directly from {total_rows:,} dataset records",
            "chart_type": eff_type,
            "x_key": "label",
            "series": series_spec,
            "data": rows,
        }
        return {"chart_generated": True, "title": chart["title"], "points": len(rows), "data": rows}, chart

    def _tool_model_prediction_summary(
        self,
        db: Session,
        dataset: Dataset,
        df: pd.DataFrame,
        has_target: bool,
    ) -> Dict[str, Any]:
        compatible, missing_cols = dataset_service.check_telco_compatibility(df)
        if not compatible:
            return {
                "available": False,
                "message": "Dataset is incompatible with the trained Telco Gradient Boosting model.",
                "missing_columns": missing_cols,
            }

        summary, _, errors = model_service.predict_batch(df)
        out: Dict[str, Any] = {
            "available": True,
            "note": "Values below are probabilistic ML model estimates, not guaranteed outcomes.",
            "prediction_summary": summary,
            "invalid_record_count": len(errors),
        }
        if has_target:
            out["model_evaluation"] = dataset_service.get_or_compute_evaluation(db, dataset)
        return out


assistant_tools = AssistantAnalyticsToolkit()
