import io
import json
import uuid
from collections import OrderedDict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.config import UPLOAD_DIR
from backend.models.db_models import Dataset, DatasetAnalysis
from backend.services.model_service import RAW_FEATURES, model_service
from backend.utils.security import resolve_user_storage_path

# Common churn column names in lowercase
CHURN_NAME_CANDIDATES = [
    "churn",
    "churn_status",
    "is_churned",
    "is_churn",
    "churned",
    "attrition",
    "attrition_flag",
    "customerstatus",
    "customer_status",
    "exited",
    "status",
    "target",
]

POSITIVE_LABEL_CANDIDATES = {
    "yes", "1", "1.0", "true", "churn", "churned", "attrited",
    "attrited customer", "exited", "left", "cancelled", "canceled", "inactive"
}

NEGATIVE_LABEL_CANDIDATES = {
    "no", "0", "0.0", "false", "no churn", "retained", "active",
    "existing customer", "stayed", "current"
}

ID_NAME_CANDIDATES = [
    "customerid", "customer_id", "client_id", "account_id", "user_id",
    "subscriber_id", "member_id", "id", "clientnum"
]

class DatasetService:
    def __init__(self, max_cache_size: int = 20):
        self._df_cache: OrderedDict[Tuple[int, str], pd.DataFrame] = OrderedDict()
        self._max_cache_size = max_cache_size

    def _read_dataframe_from_bytes(self, contents: bytes, ext: str) -> pd.DataFrame:
        try:
            if ext == ".csv":
                try:
                    df = pd.read_csv(io.BytesIO(contents))
                except UnicodeDecodeError:
                    df = pd.read_csv(io.BytesIO(contents), encoding="latin-1")
            elif ext == ".xlsx":
                df = pd.read_excel(io.BytesIO(contents), engine="openpyxl")
            elif ext == ".xls":
                df = pd.read_excel(io.BytesIO(contents), engine="xlrd")
            else:
                raise HTTPException(status_code=400, detail=f"Unsupported extension '{ext}'.")
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to parse dataset file: {str(e)}")

        if df.empty or len(df.columns) == 0:
            raise HTTPException(status_code=400, detail="Uploaded dataset contains no rows or columns.")

        # Normalize column names to strings without leading/trailing whitespace
        df.columns = [str(c).strip() for c in df.columns]
        return df

    def load_dataset_df(self, dataset: Dataset) -> pd.DataFrame:
        cache_key = (dataset.id, str(dataset.updated_at))
        if cache_key in self._df_cache:
            self._df_cache.move_to_end(cache_key)
            return self._df_cache[cache_key]

        path = resolve_user_storage_path(UPLOAD_DIR, dataset.owner_id, dataset.stored_filename)
        if not path.exists():
            raise HTTPException(status_code=404, detail="Dataset file not found in storage.")

        contents = path.read_bytes()
        df = self._read_dataframe_from_bytes(contents, dataset.file_type)

        self._df_cache[cache_key] = df
        if len(self._df_cache) > self._max_cache_size:
            self._df_cache.popitem(last=False)
        return df

    def detect_schema_and_mapping(self, df: pd.DataFrame) -> Dict[str, Any]:
        cols = list(df.columns)
        n_rows = len(df)

        # 1. Detect Customer ID column
        customer_id_col = None
        for col in cols:
            if col.lower() in ID_NAME_CANDIDATES:
                customer_id_col = col
                break
        if not customer_id_col and n_rows > 0:
            for col in cols:
                if df[col].nunique(dropna=True) == n_rows and df[col].dtype == object:
                    customer_id_col = col
                    break

        # 2. Detect Churn target column
        churn_target_col = None
        detection_confidence = "none"
        positive_label = None
        negative_label = None

        # Priority 1: exact or substring match in CHURN_NAME_CANDIDATES
        for candidate in CHURN_NAME_CANDIDATES:
            for col in cols:
                col_l = col.lower()
                if col_l == candidate or (candidate in col_l and len(col_l) < 30):
                    nunique = df[col].nunique(dropna=True)
                    if 2 <= nunique <= 5:
                        churn_target_col = col
                        detection_confidence = "high" if col_l in CHURN_NAME_CANDIDATES else "medium"
                        break
            if churn_target_col:
                break

        if churn_target_col:
            unique_vals = [str(v).strip() for v in df[churn_target_col].dropna().unique().tolist()]
            for val in unique_vals:
                if val.lower() in POSITIVE_LABEL_CANDIDATES and positive_label is None:
                    positive_label = val
                elif val.lower() in NEGATIVE_LABEL_CANDIDATES and negative_label is None:
                    negative_label = val
            if positive_label is None and len(unique_vals) == 2:
                # Choose minority class or second class as default positive suggestion with medium confidence
                counts = df[churn_target_col].astype(str).str.strip().value_counts()
                positive_label = str(counts.index[-1])
                negative_label = str(counts.index[0])
                if detection_confidence == "high":
                    detection_confidence = "medium"

        # 3. Classify numerical, categorical, and date columns
        numerical_cols = []
        categorical_cols = []
        date_col = None

        for col in cols:
            if col in {customer_id_col, churn_target_col}:
                continue
            series = df[col]
            if pd.api.types.is_datetime64_any_dtype(series):
                if date_col is None:
                    date_col = col
                continue
            if pd.api.types.is_numeric_dtype(series):
                # Check if it's binary 0/1 flag with small unique count vs continuous numerical
                if series.nunique(dropna=True) <= 2 and set(series.dropna().unique()).issubset({0, 1}):
                    categorical_cols.append(col)
                else:
                    numerical_cols.append(col)
            else:
                # Try parsing as numeric (e.g. Telco TotalCharges with spaces)
                cleaned = pd.to_numeric(series.replace(r"^\s*$", np.nan, regex=True), errors="coerce")
                non_null_orig = series.notna().sum()
                if non_null_orig > 0 and cleaned.notna().sum() / non_null_orig > 0.90:
                    numerical_cols.append(col)
                else:
                    # Check if date string
                    if date_col is None and any(k in col.lower() for k in ["date", "time", "created", "joined"]):
                        try:
                            parsed = pd.to_datetime(series.dropna().head(25), errors="raise")
                            if len(parsed) > 0:
                                date_col = col
                                continue
                        except Exception:
                            pass
                    categorical_cols.append(col)

        return {
            "customer_id_col": customer_id_col,
            "churn_target_col": churn_target_col,
            "positive_label": positive_label,
            "negative_label": negative_label,
            "detection_confidence": detection_confidence,
            "numerical_cols": numerical_cols,
            "categorical_cols": categorical_cols,
            "date_col": date_col,
        }

    def profile_dataframe(self, df: pd.DataFrame, mapping: Optional[Dict[str, Any]] = None) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
        row_count = int(len(df))
        col_count = int(len(df.columns))
        total_cells = row_count * col_count
        total_missing = int(df.isna().sum().sum())
        missing_pct = round((total_missing / total_cells) * 100, 2) if total_cells > 0 else 0.0
        duplicate_count = int(df.duplicated().sum())

        warnings: List[Dict[str, Any]] = []
        if duplicate_count > 0:
            warnings.append({
                "severity": "warning",
                "message": f"Detected {duplicate_count} duplicate record(s) ({round(duplicate_count / max(row_count, 1) * 100, 1)}% of rows)."
            })
        if missing_pct > 5.0:
            warnings.append({
                "severity": "warning",
                "message": f"Dataset has {missing_pct}% overall missing values across columns."
            })

        columns_profile = []
        for col in df.columns:
            series = df[col]
            missing_c = int(series.isna().sum())
            missing_c_pct = round((missing_c / row_count) * 100, 2) if row_count > 0 else 0.0
            unique_c = int(series.nunique(dropna=True))

            if missing_c_pct > 20.0:
                warnings.append({
                    "severity": "warning",
                    "column": col,
                    "message": f"Column '{col}' has {missing_c_pct}% missing values."
                })
            if unique_c <= 1 and row_count > 1:
                warnings.append({
                    "severity": "info",
                    "column": col,
                    "message": f"Column '{col}' has constant/zero variance ({unique_c} unique value)."
                })

            is_num = False
            num_series = None
            if pd.api.types.is_numeric_dtype(series):
                is_num = True
                num_series = series
            elif mapping and col in mapping.get("numerical_cols", []):
                is_num = True
                num_series = pd.to_numeric(series.replace(r"^\s*$", np.nan, regex=True), errors="coerce")

            col_info: Dict[str, Any] = {
                "name": col,
                "raw_dtype": str(series.dtype),
                "inferred_type": "numerical" if is_num else "categorical",
                "missing_count": missing_c,
                "missing_pct": missing_c_pct,
                "unique_count": unique_c,
                "sample_values": [str(v) for v in series.dropna().head(3).tolist()],
            }

            if is_num and num_series is not None and num_series.dropna().shape[0] > 0:
                desc = num_series.dropna()
                col_info["stats"] = {
                    "mean": round(float(desc.mean()), 2),
                    "std": round(float(desc.std()), 2) if len(desc) > 1 else 0.0,
                    "min": round(float(desc.min()), 2),
                    "q25": round(float(desc.quantile(0.25)), 2),
                    "median": round(float(desc.median()), 2),
                    "q75": round(float(desc.quantile(0.75)), 2),
                    "max": round(float(desc.max()), 2),
                }
            else:
                vc = series.astype(str).value_counts().head(5)
                col_info["top_values"] = [
                    {"value": str(k), "count": int(v)} for k, v in vc.items()
                ]

            columns_profile.append(col_info)

        if mapping and not mapping.get("churn_target_col"):
            warnings.append({
                "severity": "info",
                "message": "No churn target column was automatically detected. Map a target column below to unlock churn rate analytics, or inspect exploratory distributions."
            })

        profile = {
            "row_count": row_count,
            "column_count": col_count,
            "missing_percentage": missing_pct,
            "duplicate_count": duplicate_count,
            "columns": columns_profile,
        }
        return profile, warnings

    def check_telco_compatibility(self, df: pd.DataFrame) -> Tuple[bool, List[str]]:
        missing_cols = [col for col in RAW_FEATURES if col not in df.columns]
        return len(missing_cols) == 0, missing_cols

    def save_uploaded_dataset(
        self,
        db: Session,
        owner_id: int,
        contents: bytes,
        safe_filename: str,
        ext: str,
        custom_name: Optional[str] = None,
    ) -> Dataset:
        df = self._read_dataframe_from_bytes(contents, ext)
        mapping = self.detect_schema_and_mapping(df)
        profile, warnings = self.profile_dataframe(df, mapping)
        is_telco_compat, _ = self.check_telco_compatibility(df)

        stored_filename = f"{uuid.uuid4().hex}_{safe_filename}"
        dest_path = resolve_user_storage_path(UPLOAD_DIR, owner_id, stored_filename)
        dest_path.write_bytes(contents)

        dataset_name = (custom_name or Path(safe_filename).stem).strip()[:200]
        evaluation = model_service.evaluate_dataset(df, mapping, dataset_name)
        dataset = Dataset(
            owner_id=owner_id,
            name=dataset_name,
            original_filename=safe_filename,
            stored_filename=stored_filename,
            file_type=ext,
            file_size_bytes=len(contents),
            row_count=profile["row_count"],
            column_count=profile["column_count"],
            missing_percentage=profile["missing_percentage"],
            duplicate_count=profile["duplicate_count"],
            profile_json=json.dumps(profile),
            mapping_json=json.dumps(mapping),
            quality_warnings_json=json.dumps(warnings),
            evaluation_json=json.dumps(evaluation),
            processing_status="processed",
            processing_error="",
            is_telco_compatible=is_telco_compat,
        )
        db.add(dataset)
        db.commit()
        db.refresh(dataset)

        # Record initial analysis snapshot
        analysis = DatasetAnalysis(
            dataset_id=dataset.id,
            owner_id=owner_id,
            analysis_summary_json=json.dumps({
                "row_count": dataset.row_count,
                "column_count": dataset.column_count,
                "churn_target": mapping.get("churn_target_col"),
            }),
        )
        db.add(analysis)
        db.commit()
        return dataset

    def get_user_dataset(self, db: Session, dataset_id: int, owner_id: int) -> Dataset:
        dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found.")
        if dataset.owner_id != owner_id:
            raise HTTPException(status_code=403, detail="Access denied: you do not own this dataset.")
        return dataset

    def update_mapping(
        self,
        db: Session,
        dataset: Dataset,
        name: Optional[str],
        customer_id_col: Optional[str],
        churn_target_col: Optional[str],
        positive_label: Optional[str],
        negative_label: Optional[str],
        numerical_cols: List[str],
        categorical_cols: List[str],
        date_col: Optional[str],
    ) -> Dataset:
        df = self.load_dataset_df(dataset)
        valid_cols = set(df.columns)

        for col in [customer_id_col, churn_target_col, date_col]:
            if col and col not in valid_cols:
                raise HTTPException(status_code=400, detail=f"Column '{col}' does not exist in dataset.")

        for col in numerical_cols + categorical_cols:
            if col not in valid_cols:
                raise HTTPException(status_code=400, detail=f"Column '{col}' does not exist in dataset.")

        if churn_target_col and positive_label:
            unique_vals = set(df[churn_target_col].dropna().astype(str).str.strip().unique().tolist())
            if str(positive_label).strip() not in unique_vals:
                raise HTTPException(
                    status_code=400,
                    detail=f"Positive label '{positive_label}' not found in column '{churn_target_col}'."
                )

        mapping = {
            "customer_id_col": customer_id_col,
            "churn_target_col": churn_target_col,
            "positive_label": positive_label,
            "negative_label": negative_label,
            "detection_confidence": "manual",
            "numerical_cols": numerical_cols,
            "categorical_cols": categorical_cols,
            "date_col": date_col,
        }
        profile, warnings = self.profile_dataframe(df, mapping)

        if name:
            dataset.name = name.strip()[:200]
        evaluation = model_service.evaluate_dataset(df, mapping, dataset.name)
        dataset.mapping_json = json.dumps(mapping)
        dataset.profile_json = json.dumps(profile)
        dataset.quality_warnings_json = json.dumps(warnings)
        dataset.evaluation_json = json.dumps(evaluation)
        dataset.processing_status = "processed"
        dataset.processing_error = ""
        db.commit()
        db.refresh(dataset)
        return dataset

    def get_or_compute_evaluation(self, db: Session, dataset: Dataset) -> Dict[str, Any]:
        if dataset.evaluation_json and dataset.evaluation_json != "{}":
            try:
                parsed = json.loads(dataset.evaluation_json)
                if "available" in parsed:
                    parsed["dataset_name"] = dataset.name
                    return parsed
            except Exception:
                pass
        df = self.load_dataset_df(dataset)
        mapping = json.loads(dataset.mapping_json or "{}")
        evaluation = model_service.evaluate_dataset(df, mapping, dataset.name)
        dataset.evaluation_json = json.dumps(evaluation)
        db.commit()
        return evaluation

    def delete_dataset(self, db: Session, dataset: Dataset) -> None:
        path = resolve_user_storage_path(UPLOAD_DIR, dataset.owner_id, dataset.stored_filename)
        if path.exists():
            try:
                path.unlink()
            except Exception:
                pass
        # Purge cache entries for this dataset
        for key in list(self._df_cache.keys()):
            if key[0] == dataset.id:
                del self._df_cache[key]
        db.delete(dataset)
        db.commit()

    def get_preview(self, dataset: Dataset, limit: int = 50) -> Dict[str, Any]:
        df = self.load_dataset_df(dataset)
        preview_df = df.head(limit).copy()
        # Convert NaN/NaT to None for JSON serialization
        preview_df = preview_df.astype(object).where(pd.notnull(preview_df), None)
        return {
            "columns": list(df.columns),
            "rows": preview_df.to_dict(orient="records"),
            "total_rows": len(df),
            "preview_count": len(preview_df),
        }

dataset_service = DatasetService()
