from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple
import json
import joblib
import numpy as np
import pandas as pd
from fastapi import HTTPException
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

BASE_DIR = Path(__file__).resolve().parent.parent.parent
MODEL_PATH = BASE_DIR / "Models" / "customer_churn_model.pkl"
FEATURE_PATH = BASE_DIR / "Models" / "feature_columns.json"
METADATA_PATH = BASE_DIR / "Models" / "model_metadata.pkl"

RAW_FEATURES = [
    "gender",
    "SeniorCitizen",
    "Partner",
    "Dependents",
    "tenure",
    "PhoneService",
    "MultipleLines",
    "InternetService",
    "OnlineSecurity",
    "OnlineBackup",
    "DeviceProtection",
    "TechSupport",
    "StreamingTV",
    "StreamingMovies",
    "Contract",
    "PaperlessBilling",
    "PaymentMethod",
    "MonthlyCharges",
    "TotalCharges"
]

SERVICE_COLUMNS = [
    "OnlineSecurity",
    "OnlineBackup",
    "DeviceProtection",
    "TechSupport",
    "StreamingTV",
    "StreamingMovies"
]

VALID_CATEGORICAL_VALUES = {
    "gender": {"Female", "Male"},
    "Partner": {"Yes", "No"},
    "Dependents": {"Yes", "No"},
    "PhoneService": {"Yes", "No"},
    "MultipleLines": {"No phone service", "No", "Yes"},
    "InternetService": {"DSL", "Fiber optic", "No"},
    "OnlineSecurity": {"No", "Yes", "No internet service"},
    "OnlineBackup": {"No", "Yes", "No internet service"},
    "DeviceProtection": {"No", "Yes", "No internet service"},
    "TechSupport": {"No", "Yes", "No internet service"},
    "StreamingTV": {"No", "Yes", "No internet service"},
    "StreamingMovies": {"No", "Yes", "No internet service"},
    "Contract": {"Month-to-month", "One year", "Two year"},
    "PaperlessBilling": {"Yes", "No"},
    "PaymentMethod": {
        "Electronic check",
        "Mailed check",
        "Bank transfer (automatic)",
        "Credit card (automatic)",
    },
}

class ModelService:
    def __init__(self):
        self.model = None
        self.feature_columns = []
        self.metadata = {}
        self._load_artifacts()

    def _load_artifacts(self):
        if not MODEL_PATH.exists():
            raise FileNotFoundError(f"Model file not found at {MODEL_PATH}")
        if not FEATURE_PATH.exists():
            raise FileNotFoundError(f"Feature config not found at {FEATURE_PATH}")

        self.model = joblib.load(MODEL_PATH)
        with open(FEATURE_PATH, "r", encoding="utf-8") as f:
            self.feature_columns = json.load(f)

        if METADATA_PATH.exists():
            try:
                self.metadata = joblib.load(METADATA_PATH)
                # Convert any numpy types to python standard types
                for k, v in list(self.metadata.items()):
                    if hasattr(v, "item"):
                        self.metadata[k] = v.item()
            except Exception:
                self.metadata = {}

    def get_metadata(self) -> Dict[str, Any]:
        return {
            "model_name": self.metadata.get("model_name", "Gradient Boosting"),
            "accuracy": float(self.metadata.get("accuracy", 0.7984)),
            "precision": float(self.metadata.get("precision", 0.6552)),
            "recall": float(self.metadata.get("recall", 0.5080)),
            "f1_score": float(self.metadata.get("f1_score", 0.5723)),
            "roc_auc": float(self.metadata.get("roc_auc", 0.8454)),
            "n_features": len(self.feature_columns),
            "algorithm": "GradientBoostingClassifier (scikit-learn 1.6.1)",
            "hyperparameters": {
                "n_estimators": 200,
                "learning_rate": 0.05,
                "max_depth": 2,
                "random_state": 42
            }
        }

    def engineer_features(self, df_raw: pd.DataFrame) -> pd.DataFrame:
        df = df_raw[RAW_FEATURES].copy()

        # Numeric conversions
        numeric_cols = ["SeniorCitizen", "tenure", "MonthlyCharges", "TotalCharges"]
        for col in numeric_cols:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0.0)

        # 1. TenureGroup
        df["TenureGroup"] = pd.cut(
            df["tenure"],
            bins=[0, 12, 24, 48, 60, 72],
            labels=[
                "0-12 Months",
                "13-24 Months",
                "25-48 Months",
                "49-60 Months",
                "61-72 Months"
            ],
            include_lowest=True
        )

        # 2. TotalServices
        df["TotalServices"] = (df[SERVICE_COLUMNS] == "Yes").sum(axis=1)

        # 3. HasTechSupport
        df["HasTechSupport"] = (df["TechSupport"] == "Yes").astype(int)

        # 4. TenureCategory
        df["TenureCategory"] = pd.cut(
            df["tenure"],
            bins=[-1, 12, 24, 48, 72],
            labels=["New", "Medium", "Long", "Loyal"]
        )

        # 5. AverageMonthlySpending (safe zero-tenure handling)
        df["AverageMonthlySpending"] = (
            df["TotalCharges"] / df["tenure"].replace(0, np.nan)
        )

        # 6. AdditionalServicesCount
        df["AdditionalServicesCount"] = (df[SERVICE_COLUMNS] == "Yes").sum(axis=1)

        # 7. ChargesCategory
        df["ChargesCategory"] = pd.cut(
            df["MonthlyCharges"],
            bins=[-np.inf, 35, 70, 100, np.inf],
            labels=["Low", "Medium", "High", "Very High"]
        )

        # Align exact columns required by model pipeline
        return df[self.feature_columns]

    @staticmethod
    def assign_risk_category(churn_probability: float) -> str:
        # Aligned with verified threshold from Customer_Churn_Prediction.ipynb (Cell 104)
        if churn_probability < 30.0:
            return "Low"
        elif churn_probability <= 60.0:
            return "Medium"
        else:
            return "High"

    @staticmethod
    def generate_recommendations(features: Dict[str, Any], risk_category: str) -> List[str]:
        recommendations = []
        if risk_category == "High":
            recommendations.append("Priority retention outreach: proactive account manager consultation")

        contract = str(features.get("Contract", ""))
        if contract == "Month-to-month":
            recommendations.append("Offer incentives or annual commitment discount for 1- or 2-year contracts")

        online_sec = str(features.get("OnlineSecurity", ""))
        if online_sec == "No":
            recommendations.append("Offer complimentary 6-month trial of Online Security package")

        tech_supp = str(features.get("TechSupport", ""))
        if tech_supp == "No":
            recommendations.append("Enroll in VIP Technical Support with dedicated fast-track helpline")

        pay_method = str(features.get("PaymentMethod", ""))
        if pay_method == "Electronic check":
            recommendations.append("Incentivize switch to automated billing (Credit card or Bank transfer)")

        try:
            tenure = float(features.get("tenure", 0))
            if tenure <= 12:
                recommendations.append("Deliver new customer milestone onboarding check-ins and satisfaction reviews")
        except Exception:
            pass

        try:
            monthly = float(features.get("MonthlyCharges", 0))
            if monthly > 75:
                recommendations.append("Review tariff plan to optimize package pricing and eliminate unused services")
        except Exception:
            pass

        if not recommendations:
            recommendations.append("Maintain high-engagement quarterly satisfaction reviews and loyalty perks")

        return recommendations

    @staticmethod
    def validate_row_values(row_dict: Dict[str, Any]) -> Optional[str]:
        for col, allowed in VALID_CATEGORICAL_VALUES.items():
            val = str(row_dict.get(col, "")).strip()
            if val not in allowed:
                return f"Invalid value '{val}' for '{col}'. Allowed: {', '.join(sorted(allowed))}"

        try:
            senior = int(float(row_dict.get("SeniorCitizen")))
            if senior not in (0, 1):
                return "SeniorCitizen must be 0 or 1."
        except Exception:
            return "SeniorCitizen must be a valid integer (0 or 1)."

        try:
            tenure = float(row_dict.get("tenure"))
            if tenure < 0 or tenure > 120:
                return "tenure must be between 0 and 120 months."
        except Exception:
            return "tenure must be a valid number."

        try:
            mc = float(row_dict.get("MonthlyCharges"))
            tc = float(row_dict.get("TotalCharges"))
            if mc < 0 or tc < 0:
                return "MonthlyCharges and TotalCharges cannot be negative."
        except Exception:
            return "MonthlyCharges and TotalCharges must be valid numbers."

        return None

    def predict_single(self, customer_id: str | None, features: Dict[str, Any]) -> Dict[str, Any]:
        missing = [col for col in RAW_FEATURES if col not in features]
        if missing:
            raise HTTPException(
                status_code=400,
                detail={
                    "message": "Missing required customer features",
                    "missing_features": missing
                }
            )

        validation_err = self.validate_row_values(features)
        if validation_err:
            raise HTTPException(
                status_code=400,
                detail={"message": validation_err}
            )

        df_raw = pd.DataFrame([features])
        df_engineered = self.engineer_features(df_raw)

        prediction = int(self.model.predict(df_engineered)[0])
        probabilities = self.model.predict_proba(df_engineered)[0]
        classes = list(self.model.classes_)
        churn_index = classes.index(1)
        churn_prob = round(float(probabilities[churn_index]) * 100, 2)
        risk_category = self.assign_risk_category(churn_prob)
        recommendations = self.generate_recommendations(features, risk_category)

        return {
            "customer_id": customer_id or "NEW-CUSTOMER",
            "prediction": prediction,
            "prediction_label": "Churn" if prediction == 1 else "No Churn",
            "churn_probability": churn_prob,
            "risk_category": risk_category,
            "model": "Gradient Boosting",
            "is_estimate": True,
            "disclaimer": "Probabilistic ML estimate based on historical Telco patterns, not a guaranteed outcome.",
            "retention_recommendations": recommendations
        }

    def predict_batch(self, df_input: pd.DataFrame) -> Tuple[Dict[str, Any], List[Dict[str, Any]], List[Dict[str, Any]]]:
        df_input.columns = [str(c).strip() for c in df_input.columns]
        missing_cols = [col for col in RAW_FEATURES if col not in df_input.columns]
        if missing_cols:
            raise HTTPException(
                status_code=400,
                detail={
                    "message": "Uploaded CSV is incompatible with the Telco Gradient Boosting model.",
                    "missing_columns": missing_cols,
                },
            )

        # Identify ID column if exists
        id_col = None
        for candidate in ["customerID", "CustomerID", "customer_id", "id", "ID"]:
            if candidate in df_input.columns:
                id_col = candidate
                break

        valid_rows = []
        invalid_rows = []

        for idx, row in df_input.iterrows():
            cid = str(row[id_col]) if id_col else f"BATCH-{idx + 1}"
            row_dict = row.to_dict()
            # Handle Telco zero-tenure blank TotalCharges cleanly
            tc_raw = row_dict.get("TotalCharges")
            if (pd.isna(tc_raw) or str(tc_raw).strip() == "") and str(row_dict.get("tenure", "")).strip() in {"0", "0.0"}:
                row_dict["TotalCharges"] = 0.0

            missing = [f for f in RAW_FEATURES if f not in row_dict or pd.isna(row_dict[f]) or str(row_dict[f]).strip() == ""]
            if missing:
                invalid_rows.append({
                    "row_index": idx + 1,
                    "customer_id": cid,
                    "reason": f"Missing or null required features: {', '.join(missing)}"
                })
                continue

            val_err = self.validate_row_values(row_dict)
            if val_err:
                invalid_rows.append({
                    "row_index": idx + 1,
                    "customer_id": cid,
                    "reason": val_err
                })
                continue

            row_dict["_customer_id"] = cid
            row_dict["_row_index"] = idx + 1
            valid_rows.append(row_dict)

        if not valid_rows:
            summary = {
                "total_records": len(df_input),
                "valid_records": 0,
                "invalid_records": len(invalid_rows),
                "high_risk_count": 0,
                "medium_risk_count": 0,
                "low_risk_count": 0,
                "average_churn_probability": 0.0
            }
            return summary, [], invalid_rows

        df_valid = pd.DataFrame(valid_rows)
        df_engineered = self.engineer_features(df_valid)

        predictions = self.model.predict(df_engineered)
        probabilities = self.model.predict_proba(df_engineered)
        classes = list(self.model.classes_)
        churn_idx = classes.index(1)

        result_list = []
        high_cnt = 0
        med_cnt = 0
        low_cnt = 0
        prob_sum = 0.0

        for i, row_dict in enumerate(valid_rows):
            pred = int(predictions[i])
            prob = round(float(probabilities[i][churn_idx]) * 100, 2)
            risk = self.assign_risk_category(prob)
            prob_sum += prob

            if risk == "High":
                high_cnt += 1
            elif risk == "Medium":
                med_cnt += 1
            else:
                low_cnt += 1

            recs = self.generate_recommendations(row_dict, risk)

            result_item = {
                "row_index": row_dict["_row_index"],
                "customer_id": row_dict["_customer_id"],
                "prediction": pred,
                "prediction_label": "Churn" if pred == 1 else "No Churn",
                "churn_probability": prob,
                "risk_category": risk,
                "gender": str(row_dict.get("gender", "")),
                "tenure": int(pd.to_numeric(row_dict.get("tenure", 0), errors="coerce") or 0),
                "contract": str(row_dict.get("Contract", "")),
                "monthly_charges": float(pd.to_numeric(row_dict.get("MonthlyCharges", 0), errors="coerce") or 0.0),
                "total_charges": float(pd.to_numeric(row_dict.get("TotalCharges", 0), errors="coerce") or 0.0),
                "retention_recommendations": recs
            }
            result_list.append(result_item)

        summary = {
            "total_records": len(df_input),
            "valid_records": len(valid_rows),
            "invalid_records": len(invalid_rows),
            "high_risk_count": high_cnt,
            "medium_risk_count": med_cnt,
            "low_risk_count": low_cnt,
            "average_churn_probability": round(prob_sum / len(valid_rows), 2)
        }

        return summary, result_list, invalid_rows

    def evaluate_dataset(
        self,
        df_input: pd.DataFrame,
        mapping: Dict[str, Any],
        dataset_name: str,
    ) -> Dict[str, Any]:
        """Dynamically evaluate the trained Gradient Boosting pipeline against a mapped dataset."""
        df = df_input.copy()
        df.columns = [str(c).strip() for c in df.columns]

        churn_col = mapping.get("churn_target_col")
        pos_label = mapping.get("positive_label")
        neg_label = mapping.get("negative_label")

        # 1. Verify actual churn labels exist
        if not churn_col or pos_label is None or churn_col not in df.columns:
            return {
                "available": False,
                "status": "unavailable_no_target",
                "dataset_name": dataset_name,
                "model_name": "Gradient Boosting",
                "evaluation_sample_count": 0,
                "skipped_rows": len(df),
                "reason": "Model evaluation unavailable — this dataset does not contain verified actual churn labels.",
                "missing_columns": [],
            }

        # 2. Verify schema compatibility with the 19 required raw Telco features
        missing_cols = [col for col in RAW_FEATURES if col not in df.columns]
        if missing_cols:
            return {
                "available": False,
                "status": "incompatible_schema",
                "dataset_name": dataset_name,
                "model_name": "Gradient Boosting",
                "evaluation_sample_count": 0,
                "skipped_rows": len(df),
                "missing_columns": missing_cols,
                "reason": (
                    f"Dataset schema is incompatible with the trained Gradient Boosting model. "
                    f"Missing {len(missing_cols)} required feature(s): {', '.join(missing_cols)}."
                ),
            }

        # 3. Validate rows & actual target labels
        pos_norm = str(pos_label).strip().lower()
        neg_norm = str(neg_label).strip().lower() if neg_label is not None and str(neg_label).strip() != "" else None

        valid_rows = []
        y_true: List[int] = []
        invalid_reasons: List[str] = []

        for idx, row in df.iterrows():
            raw_target = row.get(churn_col)
            if pd.isna(raw_target) or str(raw_target).strip() == "":
                invalid_reasons.append(f"Row {idx + 1}: missing target label")
                continue

            t_norm = str(raw_target).strip().lower()
            if t_norm == pos_norm:
                y_val = 1
            elif neg_norm is not None:
                if t_norm == neg_norm:
                    y_val = 0
                else:
                    invalid_reasons.append(f"Row {idx + 1}: unrecognized target label '{raw_target}'")
                    continue
            else:
                y_val = 0

            row_dict = row.to_dict()
            tc_raw = row_dict.get("TotalCharges")
            if (pd.isna(tc_raw) or str(tc_raw).strip() == "") and str(row_dict.get("tenure", "")).strip() in {"0", "0.0"}:
                row_dict["TotalCharges"] = 0.0

            missing_vals = [f for f in RAW_FEATURES if f not in row_dict or pd.isna(row_dict[f]) or str(row_dict[f]).strip() == ""]
            if missing_vals:
                invalid_reasons.append(f"Row {idx + 1}: missing {', '.join(missing_vals[:3])}")
                continue

            val_err = self.validate_row_values(row_dict)
            if val_err:
                invalid_reasons.append(f"Row {idx + 1}: {val_err}")
                continue

            valid_rows.append(row_dict)
            y_true.append(y_val)

        if not valid_rows:
            return {
                "available": False,
                "status": "incompatible_values",
                "dataset_name": dataset_name,
                "model_name": "Gradient Boosting",
                "evaluation_sample_count": 0,
                "skipped_rows": len(df),
                "missing_columns": [],
                "reason": (
                    "No rows passed feature and target validation for model evaluation. "
                    + (f"Sample issue: {invalid_reasons[0]}" if invalid_reasons else "")
                ),
            }

        # 4. Run preprocessing, feature engineering & inference
        df_valid = pd.DataFrame(valid_rows)
        df_engineered = self.engineer_features(df_valid)
        y_pred = [int(p) for p in self.model.predict(df_engineered)]
        probabilities = self.model.predict_proba(df_engineered)
        classes = list(self.model.classes_)
        churn_idx = classes.index(1)
        y_prob = [float(probabilities[i][churn_idx]) for i in range(len(valid_rows))]

        # 5. Compute metrics dynamically
        acc = round(float(accuracy_score(y_true, y_pred)), 4)
        prec = round(float(precision_score(y_true, y_pred, zero_division=0)), 4)
        rec = round(float(recall_score(y_true, y_pred, zero_division=0)), 4)
        f1 = round(float(f1_score(y_true, y_pred, zero_division=0)), 4)

        unique_classes = set(y_true)
        roc_auc: Optional[float] = None
        roc_auc_note: Optional[str] = None
        if len(unique_classes) == 2:
            roc_auc = round(float(roc_auc_score(y_true, y_prob)), 4)
        else:
            roc_auc_note = "ROC-AUC is undefined because only one target class is present in this dataset."

        cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
        tn, fp, fn, tp = int(cm[0][0]), int(cm[0][1]), int(cm[1][0]), int(cm[1][1])

        cls_rep_raw = classification_report(
            y_true,
            y_pred,
            labels=[0, 1],
            target_names=["Retained (0)", "Churned (1)"],
            output_dict=True,
            zero_division=0,
        )
        classification_rows = []
        for label_key in ["Retained (0)", "Churned (1)", "macro avg", "weighted avg"]:
            if label_key in cls_rep_raw:
                entry = cls_rep_raw[label_key]
                classification_rows.append({
                    "label": label_key,
                    "precision": round(float(entry.get("precision", 0.0)), 4),
                    "recall": round(float(entry.get("recall", 0.0)), 4),
                    "f1_score": round(float(entry.get("f1-score", 0.0)), 4),
                    "support": int(entry.get("support", 0)),
                })

        pos_count = int(sum(y_true))
        neg_count = int(len(y_true) - pos_count)
        pos_rate = round((pos_count / len(y_true)) * 100, 2)
        imbalance_warning = None
        if len(unique_classes) < 2:
            imbalance_warning = "Evaluation sample contains only a single class; precision/recall/ROC-AUC should be interpreted accordingly."
        elif pos_rate < 15.0 or pos_rate > 85.0:
            imbalance_warning = f"Class imbalance detected ({pos_rate}% positive churn labels). Prioritize F1-score, Recall, and ROC-AUC over raw Accuracy."

        return {
            "available": True,
            "status": "evaluated",
            "dataset_name": dataset_name,
            "model_name": "Gradient Boosting",
            "evaluation_sample_count": len(y_true),
            "skipped_rows": len(df) - len(y_true),
            "target_column": churn_col,
            "positive_label": str(pos_label),
            "metrics": {
                "accuracy": acc,
                "precision": prec,
                "recall": rec,
                "f1_score": f1,
                "roc_auc": roc_auc,
            },
            "roc_auc_note": roc_auc_note,
            "confusion_matrix": {
                "tn": tn,
                "fp": fp,
                "fn": fn,
                "tp": tp,
                "matrix": [[tn, fp], [fn, tp]],
            },
            "classification_report": classification_rows,
            "class_distribution": {
                "positive_count": pos_count,
                "negative_count": neg_count,
                "positive_rate": pos_rate,
            },
            "imbalance_warning": imbalance_warning,
            "limitation_note": (
                "Evaluated using the pre-trained Telco Gradient Boosting pipeline without retraining. "
                "Performance reflects generalization to this dataset's schema and class distribution."
            ),
        }

# Singleton instance
model_service = ModelService()
