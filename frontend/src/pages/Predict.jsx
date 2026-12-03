import { useState } from "react";
import {
  BrainCircuit,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Download,
  Sparkles,
  RefreshCw,
  Info,
} from "lucide-react";
import { predictCustomer, predictBatch } from "../api/client";

const sampleHighRisk = {
  gender: "Female",
  SeniorCitizen: 1,
  Partner: "No",
  Dependents: "No",
  tenure: 2,
  PhoneService: "Yes",
  MultipleLines: "No",
  InternetService: "Fiber optic",
  OnlineSecurity: "No",
  OnlineBackup: "No",
  DeviceProtection: "No",
  TechSupport: "No",
  StreamingTV: "Yes",
  StreamingMovies: "Yes",
  Contract: "Month-to-month",
  PaperlessBilling: "Yes",
  PaymentMethod: "Electronic check",
  MonthlyCharges: 92.5,
  TotalCharges: 185.0,
};

const sampleLoyal = {
  gender: "Male",
  SeniorCitizen: 0,
  Partner: "Yes",
  Dependents: "Yes",
  tenure: 65,
  PhoneService: "Yes",
  MultipleLines: "Yes",
  InternetService: "DSL",
  OnlineSecurity: "Yes",
  OnlineBackup: "Yes",
  DeviceProtection: "Yes",
  TechSupport: "Yes",
  StreamingTV: "No",
  StreamingMovies: "No",
  Contract: "Two year",
  PaperlessBilling: "No",
  PaymentMethod: "Credit card (automatic)",
  MonthlyCharges: 60.0,
  TotalCharges: 3900.0,
};

const sampleAverage = {
  gender: "Female",
  SeniorCitizen: 0,
  Partner: "Yes",
  Dependents: "No",
  tenure: 18,
  PhoneService: "Yes",
  MultipleLines: "No",
  InternetService: "DSL",
  OnlineSecurity: "No",
  OnlineBackup: "Yes",
  DeviceProtection: "No",
  TechSupport: "No",
  StreamingTV: "No",
  StreamingMovies: "No",
  Contract: "Month-to-month",
  PaperlessBilling: "Yes",
  PaymentMethod: "Electronic check",
  MonthlyCharges: 55.5,
  TotalCharges: 990.0,
};

export default function Predict() {
  const [activeTab, setActiveTab] = useState("single");
  const [form, setForm] = useState(sampleAverage);
  const [customerId, setCustomerId] = useState("DEMO-CUST-801");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  // Batch states
  const [batchFile, setBatchFile] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResult, setBatchResult] = useState(null);
  const [batchError, setBatchError] = useState(null);

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);

    if (Number(form.tenure) < 0 || Number(form.MonthlyCharges) < 0 || Number(form.TotalCharges) < 0) {
      setError("Numerical billing and tenure fields cannot be negative.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        customer_id: customerId || "NEW-CUSTOMER",
        features: {
          ...form,
          SeniorCitizen: Number(form.SeniorCitizen),
          tenure: Number(form.tenure),
          MonthlyCharges: Number(form.MonthlyCharges),
          TotalCharges: Number(form.TotalCharges),
        },
      };
      const res = await predictCustomer(payload);
      setResult(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : detail?.message || "Prediction request failed. Verify inputs and backend status."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBatchUpload = async (e) => {
    e.preventDefault();
    if (!batchFile) return;

    setBatchLoading(true);
    setBatchError(null);
    setBatchResult(null);

    try {
      const res = await predictBatch(batchFile);
      setBatchResult(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setBatchError(detail || "Batch prediction failed. Ensure your CSV matches the 19 required Telco features.");
    } finally {
      setBatchLoading(false);
    }
  };

  const downloadSampleCsv = () => {
    const csvContent =
      "customerID,gender,SeniorCitizen,Partner,Dependents,tenure,PhoneService,MultipleLines,InternetService,OnlineSecurity,OnlineBackup,DeviceProtection,TechSupport,StreamingTV,StreamingMovies,Contract,PaperlessBilling,PaymentMethod,MonthlyCharges,TotalCharges\n" +
      "CUST-001,Female,0,Yes,No,1,Yes,No,DSL,No,Yes,No,No,No,No,Month-to-month,Yes,Electronic check,55.5,55.5\n" +
      "CUST-002,Male,1,No,No,3,Yes,Yes,Fiber optic,No,No,No,No,Yes,Yes,Month-to-month,Yes,Electronic check,95.0,285.0\n" +
      "CUST-003,Female,0,Yes,Yes,60,Yes,Yes,Fiber optic,Yes,Yes,Yes,Yes,Yes,Yes,Two year,No,Credit card (automatic),110.5,6630.0\n";

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "retainly_telco_batch_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadBatchResultsCsv = () => {
    if (!batchResult?.predictions) return;
    const header = "customer_id,prediction_label,churn_probability,risk_category,contract,monthly_charges,total_charges,retention_recommendations\n";
    const rows = batchResult.predictions
      .map(
        (p) =>
          `"${p.customer_id}","${p.prediction_label}",${p.churn_probability},"${p.risk_category}","${p.contract}",${p.monthly_charges},${p.total_charges},"${(p.retention_recommendations || []).join("; ")}"`
      )
      .join("\n");

    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "retainly_batch_prediction_results.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-content">
      <div style={{ display: "flex", gap: 10, marginBottom: 20, borderBottom: "1px solid var(--border-light)", paddingBottom: 14 }}>
        <button
          type="button"
          className={activeTab === "single" ? "btn-primary" : "btn-secondary"}
          onClick={() => setActiveTab("single")}
        >
          <BrainCircuit size={16} /> Single Customer Prediction
        </button>
        <button
          type="button"
          className={activeTab === "batch" ? "btn-primary" : "btn-secondary"}
          onClick={() => setActiveTab("batch")}
        >
          <FileSpreadsheet size={16} /> Batch CSV / Excel Scoring
        </button>
      </div>

      {activeTab === "single" ? (
        <div>
          <div className="card" style={{ marginBottom: 18, background: "var(--bg-soft-blue)", borderColor: "#C8DEFF", padding: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)", display: "flex", alignItems: "center", gap: 6 }}>
                <Sparkles size={15} color="var(--royal)" /> Quick Sample Presets (Telco Schema):
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: "6px 12px" }}
                  onClick={() => {
                    setForm(sampleHighRisk);
                    setCustomerId("HIGH-RISK-DEMO");
                  }}
                >
                  <ShieldAlert size={13} color="var(--danger)" /> High-Risk Sample
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: "6px 12px" }}
                  onClick={() => {
                    setForm(sampleLoyal);
                    setCustomerId("LOYAL-DEMO");
                  }}
                >
                  <CheckCircle2 size={13} color="var(--success)" /> Loyal Subscriber
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: "6px 12px" }}
                  onClick={() => {
                    setForm(sampleAverage);
                    setCustomerId("DEMO-CUST-801");
                  }}
                >
                  <RefreshCw size={13} /> Reset
                </button>
              </div>
            </div>
          </div>

          <form onSubmit={handlePredict}>
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-title" style={{ marginBottom: 14 }}>1. Customer Information</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
                <div>
                  <label className="form-label">Customer ID</label>
                  <input type="text" className="form-input" value={customerId} onChange={(e) => setCustomerId(e.target.value)} />
                </div>
                <div>
                  <label className="form-label">Gender</label>
                  <select className="form-select" value={form.gender} onChange={(e) => updateField("gender", e.target.value)}>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Senior Citizen</label>
                  <select className="form-select" value={form.SeniorCitizen} onChange={(e) => updateField("SeniorCitizen", Number(e.target.value))}>
                    <option value={0}>No (0)</option>
                    <option value={1}>Yes (1)</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Partner</label>
                  <select className="form-select" value={form.Partner} onChange={(e) => updateField("Partner", e.target.value)}>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Dependents</label>
                  <select className="form-select" value={form.Dependents} onChange={(e) => updateField("Dependents", e.target.value)}>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Tenure (Months)</label>
                  <input type="number" min={0} max={72} className="form-input" value={form.tenure} onChange={(e) => updateField("tenure", Number(e.target.value))} required />
                </div>
              </div>
            </div>

            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-title" style={{ marginBottom: 14 }}>2. Services</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
                <div>
                  <label className="form-label">Phone Service</label>
                  <select className="form-select" value={form.PhoneService} onChange={(e) => updateField("PhoneService", e.target.value)}>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Multiple Lines</label>
                  <select className="form-select" value={form.MultipleLines} onChange={(e) => updateField("MultipleLines", e.target.value)}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="No phone service">No phone service</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Internet Service</label>
                  <select className="form-select" value={form.InternetService} onChange={(e) => updateField("InternetService", e.target.value)}>
                    <option value="Fiber optic">Fiber optic</option>
                    <option value="DSL">DSL</option>
                    <option value="No">No</option>
                  </select>
                </div>
                {["OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport", "StreamingTV", "StreamingMovies"].map((field) => (
                  <div key={field}>
                    <label className="form-label">{field.replace(/([A-Z])/g, " $1").trim()}</label>
                    <select className="form-select" value={form[field]} onChange={(e) => updateField(field, e.target.value)}>
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                      <option value="No internet service">No internet service</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-title" style={{ marginBottom: 14 }}>3. Billing Information</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
                <div>
                  <label className="form-label">Contract</label>
                  <select className="form-select" value={form.Contract} onChange={(e) => updateField("Contract", e.target.value)}>
                    <option value="Month-to-month">Month-to-month</option>
                    <option value="One year">One year</option>
                    <option value="Two year">Two year</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Paperless Billing</label>
                  <select className="form-select" value={form.PaperlessBilling} onChange={(e) => updateField("PaperlessBilling", e.target.value)}>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Payment Method</label>
                  <select className="form-select" value={form.PaymentMethod} onChange={(e) => updateField("PaymentMethod", e.target.value)}>
                    <option value="Electronic check">Electronic check</option>
                    <option value="Mailed check">Mailed check</option>
                    <option value="Bank transfer (automatic)">Bank transfer (automatic)</option>
                    <option value="Credit card (automatic)">Credit card (automatic)</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Monthly Charges ($)</label>
                  <input type="number" step="0.01" min={0} className="form-input" value={form.MonthlyCharges} onChange={(e) => updateField("MonthlyCharges", Number(e.target.value))} required />
                </div>
                <div>
                  <label className="form-label">Total Charges ($)</label>
                  <input type="number" step="0.01" min={0} className="form-input" value={form.TotalCharges} onChange={(e) => updateField("TotalCharges", Number(e.target.value))} required />
                </div>
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={loading} style={{ padding: "12px 26px", fontSize: 14 }}>
              <BrainCircuit size={17} />
              {loading ? "Evaluating Model..." : "Predict Churn"}
            </button>
          </form>

          {error && (
            <div className="alert alert-error" style={{ marginTop: 18 }}>
              <AlertTriangle size={17} /> <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="card" style={{ marginTop: 22, borderTop: `4px solid ${result.risk_category === "High" ? "var(--danger)" : result.risk_category === "Medium" ? "var(--gold)" : "var(--success)"}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                    Gradient Boosting Inference Output
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: "var(--navy)", display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
                    <span>{result.customer_id}</span>
                    <span className={`badge ${result.prediction === 1 ? "badge-high" : "badge-low"}`} style={{ fontSize: 12.5 }}>
                      {result.prediction_label}
                    </span>
                  </div>
                </div>
                <div>
                  {result.risk_category === "High" ? (
                    <span className="badge badge-high" style={{ fontSize: 13 }}><ShieldAlert size={14} /> High Risk (&gt;60%)</span>
                  ) : result.risk_category === "Medium" ? (
                    <span className="badge badge-medium" style={{ fontSize: 13 }}><AlertTriangle size={14} /> Medium Risk (30–60%)</span>
                  ) : (
                    <span className="badge badge-low" style={{ fontSize: 13 }}><CheckCircle2 size={14} /> Low Risk (&lt;30%)</span>
                  )}
                </div>
              </div>

              <div style={{ background: "var(--bg-soft-blue)", padding: 18, borderRadius: 10, marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--navy)" }}>Estimated Churn Probability</span>
                  <span style={{ fontSize: 24, fontWeight: 800, color: result.churn_probability > 60 ? "var(--danger)" : result.churn_probability >= 30 ? "var(--warning)" : "var(--success)" }}>
                    {result.churn_probability}%
                  </span>
                </div>
                <div style={{ width: "100%", height: 10, background: "#D5E4FA", borderRadius: 5, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(result.churn_probability, 100)}%`,
                      height: "100%",
                      background: result.churn_probability > 60 ? "var(--danger)" : result.churn_probability >= 30 ? "var(--gold)" : "var(--success)",
                    }}
                  />
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
                  <Info size={13} />
                  <span>{result.disclaimer || "Probabilistic ML estimate based on historical Telco patterns, not a guaranteed outcome."}</span>
                </div>
              </div>

              <div style={{ background: "var(--bg-page)", padding: 16, borderRadius: 8, border: "1px solid var(--border-light)" }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--navy)", marginBottom: 10 }}>
                  Suggested Retention Actions
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {result.retention_recommendations.map((rec, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--text-secondary)" }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--royal)", marginTop: 6, flexShrink: 0 }} />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Batch Prediction */
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <div>
                <div className="card-title">Compatible Batch Prediction (Telco 19-Feature Schema)</div>
                <div className="card-subtitle">
                  Upload a CSV or Excel file matching the 19 required raw Telco columns. Incompatible files are flagged clearly instead of being scored blindly.
                </div>
              </div>
            </div>

            <form onSubmit={handleBatchUpload} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="form-input"
                style={{ maxWidth: 320 }}
                onChange={(e) => setBatchFile(e.target.files?.[0] || null)}
              />
              <button type="submit" className="btn-primary" disabled={!batchFile || batchLoading}>
                <Upload size={15} />
                {batchLoading ? "Scoring Batch..." : "Run Batch Prediction"}
              </button>
              <button type="button" className="btn-secondary" onClick={downloadSampleCsv}>
                <Download size={15} /> Download Compatible CSV Template
              </button>
            </form>

            {batchError && (
              <div className="alert alert-error" style={{ marginTop: 16, flexDirection: "column", gap: 4 }}>
                <div style={{ fontWeight: 700 }}>
                  {typeof batchError === "string" ? batchError : batchError.message || "Incompatible dataset"}
                </div>
                {batchError.missing_columns && (
                  <div style={{ fontSize: 12.5 }}>
                    Missing required columns: <code>{batchError.missing_columns.join(", ")}</code>
                  </div>
                )}
              </div>
            )}
          </div>

          {batchResult && (
            <div>
              <div className="kpi-grid-4">
                <div className="kpi-card">
                  <div className="kpi-label">Valid / Total</div>
                  <div className="kpi-value">{batchResult.summary.valid_records} / {batchResult.summary.total_records}</div>
                  <div className="kpi-desc">{batchResult.summary.invalid_records} invalid rows flagged</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">High Risk</div>
                  <div className="kpi-value" style={{ color: "var(--danger)" }}>{batchResult.summary.high_risk_count}</div>
                  <div className="kpi-desc">Prob &gt; 60%</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Medium / Low Risk</div>
                  <div className="kpi-value">{batchResult.summary.medium_risk_count} / {batchResult.summary.low_risk_count}</div>
                  <div className="kpi-desc">30–60% / &lt;30%</div>
                </div>
                <div className="kpi-card accent">
                  <div className="kpi-label">Avg Churn Prob</div>
                  <div className="kpi-value">{batchResult.summary.average_churn_probability}%</div>
                  <div className="kpi-desc">Mean model estimate</div>
                </div>
              </div>

              {batchResult.errors?.length > 0 && (
                <div className="alert alert-warning" style={{ flexDirection: "column", gap: 4, marginBottom: 16 }}>
                  <strong>Validation Report ({batchResult.errors.length} invalid rows skipped):</strong>
                  {batchResult.errors.slice(0, 5).map((err, i) => (
                    <div key={i} style={{ fontSize: 12 }}>
                      Row {err.row_index} ({err.customer_id}): {err.reason}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: "var(--navy)" }}>
                  Batch Prediction Results ({batchResult.predictions.length} records)
                </h3>
                <button type="button" className="btn-primary" onClick={downloadBatchResultsCsv}>
                  <Download size={15} /> Download Results CSV
                </button>
              </div>

              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer ID</th>
                      <th>Contract</th>
                      <th>Monthly Fee</th>
                      <th>Predicted Label</th>
                      <th>Churn Probability</th>
                      <th>Risk Tier</th>
                      <th>Top Suggested Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResult.predictions.slice(0, 50).map((row, i) => (
                      <tr key={i}>
                        <td style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>{row.customer_id}</td>
                        <td>{row.contract}</td>
                        <td>${Number(row.monthly_charges).toFixed(2)}</td>
                        <td>
                          <span className={`badge ${row.prediction === 1 ? "badge-high" : "badge-low"}`}>{row.prediction_label}</span>
                        </td>
                        <td style={{ fontWeight: 700 }}>{row.churn_probability}%</td>
                        <td>
                          <span className={`badge badge-${row.risk_category.toLowerCase()}`}>{row.risk_category}</span>
                        </td>
                        <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                          {(row.retention_recommendations || [])[0] || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
