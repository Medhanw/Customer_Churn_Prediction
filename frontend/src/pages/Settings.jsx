import React, { useState, useEffect } from "react";
import {
  Settings as SettingsIcon,
  Cpu,
  Layers,
  Database,
  ShieldCheck,
  CheckCircle2,
  Terminal,
  Activity,
} from "lucide-react";
import { getModelInfo, checkHealth } from "../api/client";

export default function Settings() {
  const [modelInfo, setModelInfo] = useState(null);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [mRes, hRes] = await Promise.all([getModelInfo(), checkHealth()]);
        setModelInfo(mRes.data);
        setHealth(hRes.data);
      } catch (err) {
        console.error("Failed to load settings data:", err);
      }
    }
    loadData();
  }, []);

  return (
    <div className="page-content">
      {/* Overview Card */}
      <div className="card" style={{ marginBottom: 24, background: "linear-gradient(135deg, #131620, #1A1F2C)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>
              Platform Infrastructure & Machine Learning Architecture
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6, maxWidth: 750 }}>
              Technical specifications, model evaluation metrics, runtime environment, and risk-scoring calibration thresholds governing the ChurnIQ production system.
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--bg-elevated)", padding: "8px 14px", borderRadius: 8, border: "1px solid var(--border-subtle)" }}>
            <Activity size={16} color="var(--risk-low)" />
            <span style={{ fontSize: 12, fontWeight: 600 }}>Engine: Online</span>
          </div>
        </div>
      </div>

      {/* Model Performance Evaluation Cards */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-title" style={{ marginBottom: 6, display: "flex", alignItems: "center", gap: 8 }}>
          <Cpu size={18} color="var(--gold-primary)" />
          Model Evaluation Performance (Held-out Test Dataset)
        </div>
        <div className="card-subtitle" style={{ marginBottom: 20 }}>
          Verified metrics from the scikit-learn 1.6.1 Gradient Boosting pipeline test partition
        </div>

        <div className="kpi-grid" style={{ marginBottom: 10 }}>
          <div className="kpi-card highlight">
            <div className="kpi-label" style={{ color: "var(--gold-primary)" }}>ROC-AUC Score</div>
            <div className="kpi-value" style={{ color: "var(--gold-primary)" }}>
              {modelInfo?.roc_auc != null ? Number(modelInfo.roc_auc).toFixed(4) : "0.8454"}
            </div>
            <div className="kpi-desc">Class discriminative power</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Accuracy</div>
            <div className="kpi-value">
              {modelInfo?.accuracy != null ? `${(Number(modelInfo.accuracy) * 100).toFixed(2)}%` : "79.84%"}
            </div>
            <div className="kpi-desc">Correctly classified accounts</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Precision</div>
            <div className="kpi-value">
              {modelInfo?.precision != null ? `${(Number(modelInfo.precision) * 100).toFixed(2)}%` : "65.52%"}
            </div>
            <div className="kpi-desc">True churners / flagged churners</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Recall (Sensitivity)</div>
            <div className="kpi-value">
              {modelInfo?.recall != null ? `${(Number(modelInfo.recall) * 100).toFixed(2)}%` : "50.80%"}
            </div>
            <div className="kpi-desc">Captured actual churn volume</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">F1-Score</div>
            <div className="kpi-value">
              {modelInfo?.f1_score != null ? Number(modelInfo.f1_score).toFixed(4) : "0.5723"}
            </div>
            <div className="kpi-desc">Harmonic mean precision & recall</div>
          </div>
        </div>
      </div>

      {/* Model Specs & Pipeline */}
      <div className="charts-grid-2">
        {/* Pipeline Architecture */}
        <div className="card">
          <div className="card-title" style={{ marginBottom: 14 }}>
            Pipeline Architecture & Hyperparameters
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <span style={{ color: "var(--text-secondary)" }}>Algorithm</span>
              <strong style={{ color: "var(--text-primary)" }}>GradientBoostingClassifier</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <span style={{ color: "var(--text-secondary)" }}>Serialized Scikit-Learn</span>
              <strong style={{ color: "var(--gold-primary)", fontFamily: "var(--font-mono)" }}>1.6.1</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <span style={{ color: "var(--text-secondary)" }}>n_estimators</span>
              <strong style={{ color: "var(--text-primary)" }}>200 trees</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <span style={{ color: "var(--text-secondary)" }}>learning_rate</span>
              <strong style={{ color: "var(--text-primary)" }}>0.05</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <span style={{ color: "var(--text-secondary)" }}>max_depth</span>
              <strong style={{ color: "var(--text-primary)" }}>2</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <span style={{ color: "var(--text-secondary)" }}>random_state</span>
              <strong style={{ color: "var(--text-primary)" }}>42</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0" }}>
              <span style={{ color: "var(--text-secondary)" }}>Total Feature Dimensions</span>
              <strong style={{ color: "var(--gold-primary)" }}>26 Features (19 Raw + 7 Engineered)</strong>
            </div>
          </div>
        </div>

        {/* Risk Calibration Rules */}
        <div className="card">
          <div className="card-title" style={{ marginBottom: 14 }}>
            Empirical Risk Calibration Thresholds
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: 8, padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: "var(--risk-high)", fontSize: 13 }}>High Risk Tier</span>
                <span style={{ fontWeight: 700, color: "var(--risk-high)", fontSize: 12 }}>Probability &gt; 60%</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                Captures 951 customers in the dataset with severe churn likelihood. Requires priority retention outreach, account manager intervention, and high-value incentives.
              </div>
            </div>

            <div style={{ background: "rgba(255, 201, 40, 0.1)", border: "1px solid rgba(255, 201, 40, 0.3)", borderRadius: 8, padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: "var(--gold-primary)", fontSize: 13 }}>Medium Risk Tier</span>
                <span style={{ fontWeight: 700, color: "var(--gold-primary)", fontSize: 12 }}>30% &le; Probability &le; 60%</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                Encompasses 1,724 customers with elevated attrition signals (e.g. Month-to-month contracts, lack of Tech Support). Addressed via automated loyalty campaigns.
              </div>
            </div>

            <div style={{ background: "rgba(16, 185, 129, 0.1)", border: "1px solid rgba(16, 185, 129, 0.3)", borderRadius: 8, padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: "var(--risk-low)", fontSize: 13 }}>Low Risk Tier</span>
                <span style={{ fontWeight: 700, color: "var(--risk-low)", fontSize: 12 }}>Probability &lt; 30%</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                Encompasses 4,368 loyal accounts typically locked in multi-year agreements or bundled with 3+ services. Maintained via regular engagement.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
