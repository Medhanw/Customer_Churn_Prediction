import { AlertTriangle, CheckCircle2, Cpu, Info, ShieldAlert } from "lucide-react";

export default function ModelPerformancePanel({ evaluation, loading = false }) {
  if (loading) {
    return (
      <div className="card" style={{ padding: 28, textAlign: "center", color: "var(--text-muted)" }}>
        Evaluating trained model against selected dataset...
      </div>
    );
  }

  if (!evaluation) {
    return (
      <div className="card">
        <div className="alert alert-info" style={{ marginBottom: 0 }}>
          <Info size={17} />
          <span>Select an uploaded dataset to inspect dynamic model evaluation results.</span>
        </div>
      </div>
    );
  }

  if (!evaluation.available) {
    const isNoTarget = evaluation.status === "unavailable_no_target";
    return (
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              <Cpu size={17} color="var(--royal)" /> Model Performance — {evaluation.dataset_name}
            </div>
            <div className="card-subtitle">Dynamic evaluation against verified dataset labels</div>
          </div>
          <span className="badge badge-medium">Evaluation Unavailable</span>
        </div>

        <div className={`alert ${isNoTarget ? "alert-info" : "alert-warning"}`} style={{ flexDirection: "column", gap: 6, marginBottom: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
            {isNoTarget ? <Info size={17} /> : <AlertTriangle size={17} />}
            <span>{evaluation.reason}</span>
          </div>
          {evaluation.missing_columns?.length > 0 && (
            <div style={{ fontSize: 12.5 }}>
              Missing required Telco features ({evaluation.missing_columns.length}):{" "}
              <code style={{ fontFamily: "var(--font-mono)" }}>{evaluation.missing_columns.join(", ")}</code>
            </div>
          )}
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            Retainly never displays metrics from the original Telco dataset or fabricated scores when a dataset is incompatible or lacks verified churn labels.
          </div>
        </div>
      </div>
    );
  }

  const m = evaluation.metrics || {};
  const cm = evaluation.confusion_matrix || {};
  const clsReport = evaluation.classification_report || [];
  const dist = evaluation.class_distribution || {};

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">
            <Cpu size={18} color="var(--royal)" /> Model Performance — {evaluation.dataset_name}
          </div>
          <div className="card-subtitle">
            Evaluated on <strong>{evaluation.evaluation_sample_count?.toLocaleString()}</strong> valid rows
            {evaluation.skipped_rows > 0 ? ` (${evaluation.skipped_rows} skipped due to missing/invalid values)` : ""} &bull; Target: <code>{evaluation.target_column}</code> (Positive = &quot;{evaluation.positive_label}&quot;)
          </div>
        </div>
        <span className="badge badge-low">
          <CheckCircle2 size={12} /> Evaluated
        </span>
      </div>

      {evaluation.imbalance_warning && (
        <div className="alert alert-warning" style={{ marginBottom: 16 }}>
          <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{evaluation.imbalance_warning}</span>
        </div>
      )}

      {evaluation.roc_auc_note && (
        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{evaluation.roc_auc_note}</span>
        </div>
      )}

      {/* 5 Dynamic Metric Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 20 }}>
        <div className="kpi-card">
          <div className="kpi-label">Accuracy</div>
          <div className="kpi-value" style={{ fontSize: 22 }}>{(Number(m.accuracy || 0) * 100).toFixed(2)}%</div>
          <div className="kpi-desc">Overall classification match</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Precision</div>
          <div className="kpi-value" style={{ fontSize: 22 }}>{(Number(m.precision || 0) * 100).toFixed(2)}%</div>
          <div className="kpi-desc">Positive predictive accuracy</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Recall</div>
          <div className="kpi-value" style={{ fontSize: 22 }}>{(Number(m.recall || 0) * 100).toFixed(2)}%</div>
          <div className="kpi-desc">True churners captured</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">F1-Score</div>
          <div className="kpi-value" style={{ fontSize: 22 }}>{Number(m.f1_score || 0).toFixed(4)}</div>
          <div className="kpi-desc">Harmonic mean (P &amp; R)</div>
        </div>
        <div className="kpi-card accent">
          <div className="kpi-label">ROC-AUC</div>
          <div className="kpi-value" style={{ fontSize: 22 }}>
            {m.roc_auc !== null && m.roc_auc !== undefined ? Number(m.roc_auc).toFixed(4) : "N/A"}
          </div>
          <div className="kpi-desc">{m.roc_auc !== null && m.roc_auc !== undefined ? "Class separation score" : "Single-class sample"}</div>
        </div>
      </div>

      {/* Confusion Matrix + Classification Report */}
      <div className="charts-grid-2" style={{ marginBottom: 14 }}>
        {/* 2x2 Confusion Matrix Visualization */}
        <div style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 10, padding: 16 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--navy)", marginBottom: 12 }}>
            Confusion Matrix ({evaluation.evaluation_sample_count?.toLocaleString()} samples)
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "95px 1fr 1fr", gap: 8, alignItems: "center", textAlign: "center" }}>
            <div />
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>Predicted Retained (0)</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>Predicted Churned (1)</div>

            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textAlign: "right", paddingRight: 6 }}>Actual Retained (0)</div>
            <div style={{ background: "var(--success-soft)", border: "1px solid var(--success-border)", borderRadius: 8, padding: "14px 8px" }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: "var(--success)" }}>{(cm.tn ?? 0).toLocaleString()}</div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-secondary)" }}>True Negative</div>
            </div>
            <div style={{ background: "var(--warning-soft)", border: "1px solid var(--warning-border)", borderRadius: 8, padding: "14px 8px" }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: "var(--warning)" }}>{(cm.fp ?? 0).toLocaleString()}</div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-secondary)" }}>False Positive</div>
            </div>

            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textAlign: "right", paddingRight: 6 }}>Actual Churned (1)</div>
            <div style={{ background: "var(--danger-soft)", border: "1px solid var(--danger-border)", borderRadius: 8, padding: "14px 8px" }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: "var(--danger)" }}>{(cm.fn ?? 0).toLocaleString()}</div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-secondary)" }}>False Negative</div>
            </div>
            <div style={{ background: "var(--bg-soft-blue)", border: "1px solid #C8DEFF", borderRadius: 8, padding: "14px 8px" }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: "var(--royal)" }}>{(cm.tp ?? 0).toLocaleString()}</div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-secondary)" }}>True Positive</div>
            </div>
          </div>
        </div>

        {/* Classification Report Table */}
        <div style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 10, padding: 16 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--navy)", marginBottom: 10 }}>
            Classification Report
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Class / Avg</th>
                  <th>Precision</th>
                  <th>Recall</th>
                  <th>F1-Score</th>
                  <th>Support</th>
                </tr>
              </thead>
              <tbody>
                {clsReport.map((row) => (
                  <tr key={row.label}>
                    <td style={{ fontWeight: 700, color: "var(--navy)" }}>{row.label}</td>
                    <td>{Number(row.precision).toFixed(3)}</td>
                    <td>{Number(row.recall).toFixed(3)}</td>
                    <td>{Number(row.f1_score).toFixed(3)}</td>
                    <td>{row.support?.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 10 }}>
            Actual class distribution: {dist.positive_count?.toLocaleString()} positive ({dist.positive_rate}%) &bull; {dist.negative_count?.toLocaleString()} negative.
          </div>
        </div>
      </div>

      {evaluation.limitation_note && (
        <div style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 6 }}>
          <Info size={13} />
          <span>{evaluation.limitation_note}</span>
        </div>
      )}
    </div>
  );
}
