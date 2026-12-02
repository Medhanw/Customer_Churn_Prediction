import React, { useState } from "react";
import {
  BrainCircuit,
  FileSpreadsheet,
  Upload,
  CheckCircle,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  Download,
  Sparkles,
  RefreshCw,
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
  const [activeTab, setActiveTab] = useState("single"); // "single" | "batch"
  const [form, setForm] = useState(sampleAverage);
  const [customerId, setCustomerId] = useState("DEMO-CUST-801");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  // Batch states
  const [batchFile, setBatchFile] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResult, setBatchResult] = useState(null);
  const [batchError, setBatchError] = useState("");

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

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
      setError(
        err.response?.data?.detail
          ? typeof err.response.data.detail === "string"
            ? err.response.data.detail
            : JSON.stringify(err.response.data.detail)
          : "Prediction request failed. Ensure the backend is reachable."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBatchUpload = async (e) => {
    e.preventDefault();
    if (!batchFile) return;

    setBatchLoading(true);
    setBatchError("");
    setBatchResult(null);

    try {
      const res = await predictBatch(batchFile);
      setBatchResult(res.data);
    } catch (err) {
      setBatchError(
        err.response?.data?.detail || "Batch prediction failed. Ensure the CSV file format is valid."
      );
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
    a.download = "churniq_batch_sample_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadBatchResultsCsv = () => {
    if (!batchResult || !batchResult.predictions) return;
    const header = "customer_id,prediction_label,churn_probability,risk_category,contract,monthly_charges,total_charges,retention_recommendations\n";
    const rows = batchResult.predictions.map((p) =>
      `"${p.customer_id}","${p.prediction_label}","${p.churn_probability}%","${p.risk_category}","${p.contract}",${p.monthly_charges},${p.total_charges},"${(p.retention_recommendations || []).join('; ')}"`
    ).join("\n");

    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "churniq_batch_prediction_results.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-content">
      {/* Mode Selector Tabs */}
      <div style={{ display: "flex", gap: 12, marginBottom: 24, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 16 }}>
        <button
          className={activeTab === "single" ? "btn-primary" : "btn-secondary"}
          onClick={() => setActiveTab("single")}
        >
          <BrainCircuit size={16} /> Single Customer Inference
        </button>
        <button
          className={activeTab === "batch" ? "btn-primary" : "btn-secondary"}
          onClick={() => setActiveTab("batch")}
        >
          <FileSpreadsheet size={16} /> Batch CSV Scoring
        </button>
      </div>

      {activeTab === "single" ? (
        <div>
          {/* Quick Preset Buttons */}
          <div className="card" style={{ marginBottom: 20, padding: 16, background: "var(--bg-elevated)" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                <Sparkles size={15} color="var(--gold-primary)" /> Quick Demo Presets:
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: "6px 12px", borderColor: "var(--risk-high)" }}
                  onClick={() => {
                    setForm(sampleHighRisk);
                    setCustomerId("HIGH-RISK-DEMO");
                  }}
                >
                  <ShieldAlert size={13} color="var(--risk-high)" /> Load High-Risk Sample
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: "6px 12px", borderColor: "var(--risk-low)" }}
                  onClick={() => {
                    setForm(sampleLoyal);
                    setCustomerId("LOYAL-RETAINED-DEMO");
                  }}
                >
                  <CheckCircle size={13} color="var(--risk-low)" /> Load Loyal Subscriber
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: "6px 12px" }}
                  onClick={() => {
                    setForm(sampleAverage);
                    setCustomerId("AVERAGE-CUST-DEMO");
                  }}
                >
                  <RefreshCw size={13} /> Reset Form
                </button>
              </div>
            </div>
          </div>

          <form onSubmit={handlePredict}>
            {/* Section 1: Customer Demographics */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-title" style={{ marginBottom: 16 }}>
                1. Customer Account & Demographics
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Customer ID</label>
                  <input
                    type="text"
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    style={{ width: "100%", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "8px 12px", color: "var(--text-primary)", fontSize: 13 }}
                  />
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Gender</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.gender}
                    onChange={(e) => updateField("gender", e.target.value)}
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Senior Citizen</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.SeniorCitizen}
                    onChange={(e) => updateField("SeniorCitizen", Number(e.target.value))}
                  >
                    <option value={0}>No (0)</option>
                    <option value={1}>Yes (1)</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Partner</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.Partner}
                    onChange={(e) => updateField("Partner", e.target.value)}
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Dependents</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.Dependents}
                    onChange={(e) => updateField("Dependents", e.target.value)}
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Tenure (Months)</label>
                  <input
                    type="number"
                    min={0}
                    max={72}
                    value={form.tenure}
                    onChange={(e) => updateField("tenure", Number(e.target.value))}
                    style={{ width: "100%", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "8px 12px", color: "var(--text-primary)", fontSize: 13 }}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Telecom Services */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-title" style={{ marginBottom: 16 }}>
                2. Telecom & Digital Services
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Phone Service</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.PhoneService}
                    onChange={(e) => updateField("PhoneService", e.target.value)}
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Multiple Lines</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.MultipleLines}
                    onChange={(e) => updateField("MultipleLines", e.target.value)}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="No phone service">No phone service</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Internet Service</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.InternetService}
                    onChange={(e) => updateField("InternetService", e.target.value)}
                  >
                    <option value="Fiber optic">Fiber optic</option>
                    <option value="DSL">DSL</option>
                    <option value="No">No</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Online Security</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.OnlineSecurity}
                    onChange={(e) => updateField("OnlineSecurity", e.target.value)}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="No internet service">No internet service</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Online Backup</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.OnlineBackup}
                    onChange={(e) => updateField("OnlineBackup", e.target.value)}
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                    <option value="No internet service">No internet service</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Device Protection</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.DeviceProtection}
                    onChange={(e) => updateField("DeviceProtection", e.target.value)}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="No internet service">No internet service</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Tech Support</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.TechSupport}
                    onChange={(e) => updateField("TechSupport", e.target.value)}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="No internet service">No internet service</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Streaming TV</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.StreamingTV}
                    onChange={(e) => updateField("StreamingTV", e.target.value)}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="No internet service">No internet service</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Streaming Movies</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.StreamingMovies}
                    onChange={(e) => updateField("StreamingMovies", e.target.value)}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="No internet service">No internet service</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Contract & Billing */}
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-title" style={{ marginBottom: 16 }}>
                3. Contract & Financial Billing
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Contract Term</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.Contract}
                    onChange={(e) => updateField("Contract", e.target.value)}
                  >
                    <option value="Month-to-month">Month-to-month</option>
                    <option value="One year">One year</option>
                    <option value="Two year">Two year</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Paperless Billing</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.PaperlessBilling}
                    onChange={(e) => updateField("PaperlessBilling", e.target.value)}
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Payment Method</label>
                  <select
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={form.PaymentMethod}
                    onChange={(e) => updateField("PaymentMethod", e.target.value)}
                  >
                    <option value="Electronic check">Electronic check</option>
                    <option value="Mailed check">Mailed check</option>
                    <option value="Bank transfer (automatic)">Bank transfer (automatic)</option>
                    <option value="Credit card (automatic)">Credit card (automatic)</option>
                  </select>
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Monthly Charges ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.MonthlyCharges}
                    onChange={(e) => updateField("MonthlyCharges", Number(e.target.value))}
                    style={{ width: "100%", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "8px 12px", color: "var(--text-primary)", fontSize: 13 }}
                  />
                </div>

                <div>
                  <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Total Charges ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.TotalCharges}
                    onChange={(e) => updateField("TotalCharges", Number(e.target.value))}
                    style={{ width: "100%", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "8px 12px", color: "var(--text-primary)", fontSize: 13 }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <button type="submit" className="btn-primary" disabled={loading} style={{ padding: "12px 28px", fontSize: 14 }}>
                <BrainCircuit size={17} />
                {loading ? "Running Machine Learning Inference..." : "Predict Customer Churn Risk"}
              </button>
            </div>
          </form>

          {/* Error Notice */}
          {error && (
            <div style={{ marginTop: 20, padding: 16, background: "rgba(239,68,68,0.15)", border: "1px solid var(--risk-high)", borderRadius: 8, color: "var(--risk-high)", fontSize: 13 }}>
              {error}
            </div>
          )}

          {/* Polished Result Card */}
          {result && (
            <div className="card" style={{ marginTop: 24, border: `1px solid ${result.risk_category === "High" ? "var(--risk-high)" : result.risk_category === "Medium" ? "var(--gold-primary)" : "var(--risk-low)"}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, borderBottom: "1px solid var(--border-subtle)", paddingBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 1 }}>
                    Machine Learning Model Inference Result
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4, display: "flex", alignItems: "center", gap: 12 }}>
                    <span>Account: {result.customer_id}</span>
                    {result.prediction === 1 ? (
                      <span className="badge badge-churn" style={{ fontSize: 13 }}>Predicted Churn</span>
                    ) : (
                      <span className="badge badge-retained" style={{ fontSize: 13 }}>Predicted No Churn</span>
                    )}
                  </div>
                </div>

                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Risk Category</div>
                  <div style={{ marginTop: 4 }}>
                    {result.risk_category === "High" ? (
                      <span className="badge badge-high" style={{ fontSize: 13 }}><ShieldAlert size={14} /> High Risk Tier</span>
                    ) : result.risk_category === "Medium" ? (
                      <span className="badge badge-medium" style={{ fontSize: 13 }}><AlertTriangle size={14} /> Medium Risk Tier</span>
                    ) : (
                      <span className="badge badge-low" style={{ fontSize: 13 }}><CheckCircle size={14} /> Low Risk Tier</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Probability Meter */}
              <div style={{ background: "var(--bg-elevated)", padding: 20, borderRadius: 10, marginBottom: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>
                    Calculated Churn Probability:
                  </span>
                  <span style={{ fontSize: 26, fontWeight: 800, color: result.churn_probability > 60 ? "var(--risk-high)" : result.churn_probability >= 30 ? "var(--gold-primary)" : "var(--risk-low)" }}>
                    {result.churn_probability}%
                  </span>
                </div>
                <div style={{ width: "100%", height: 10, background: "var(--bg-sidebar)", borderRadius: 5, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(result.churn_probability, 100)}%`,
                      height: "100%",
                      background: result.churn_probability > 60 ? "var(--risk-high)" : result.churn_probability >= 30 ? "var(--gold-primary)" : "var(--risk-low)",
                      borderRadius: 5,
                      transition: "width 0.5s ease",
                    }}
                  />
                </div>
              </div>

              {/* Recommended Retention Playbook */}
              <div style={{ background: "var(--bg-card)", padding: 18, borderRadius: 8, border: "1px solid var(--border-subtle)" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)", marginBottom: 12 }}>
                  Tailored Retention Actions
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {result.retention_recommendations.map((rec, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--text-secondary)" }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--gold-primary)", marginTop: 6, flexShrink: 0 }} />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Batch CSV Scoring View */
        <div>
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-title" style={{ marginBottom: 8 }}>
              Batch Customer Churn Scoring
            </div>
            <div className="card-subtitle" style={{ marginBottom: 20 }}>
              Upload a CSV file containing customer records to score large volumes simultaneously through the trained Gradient Boosting classification pipeline.
            </div>

            <form onSubmit={handleBatchUpload} style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setBatchFile(e.target.files[0])}
                style={{
                  background: "var(--bg-elevated)",
                  color: "var(--text-primary)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 8,
                  padding: "9px 12px",
                  fontSize: 13,
                }}
              />

              <button type="submit" className="btn-primary" disabled={!batchFile || batchLoading}>
                <Upload size={16} />
                {batchLoading ? "Processing Batch Predictions..." : "Upload & Score CSV"}
              </button>

              <button type="button" className="btn-secondary" onClick={downloadSampleCsv}>
                <Download size={15} /> Download Sample CSV Template
              </button>
            </form>

            {batchError && (
              <div style={{ marginTop: 16, padding: 14, background: "rgba(239,68,68,0.15)", border: "1px solid var(--risk-high)", borderRadius: 8, color: "var(--risk-high)", fontSize: 13 }}>
                {batchError}
              </div>
            )}
          </div>

          {/* Batch Prediction Results */}
          {batchResult && (
            <div>
              {/* Batch KPI Summary Cards */}
              <div className="kpi-grid" style={{ marginBottom: 20 }}>
                <div className="kpi-card">
                  <div className="kpi-label">Total Processed</div>
                  <div className="kpi-value">{batchResult.summary.total_records}</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">High-Risk Accounts</div>
                  <div className="kpi-value" style={{ color: "var(--risk-high)" }}>
                    {batchResult.summary.high_risk_count}
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">Medium-Risk Accounts</div>
                  <div className="kpi-value" style={{ color: "var(--gold-primary)" }}>
                    {batchResult.summary.medium_risk_count}
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">Low-Risk Accounts</div>
                  <div className="kpi-value" style={{ color: "var(--risk-low)" }}>
                    {batchResult.summary.low_risk_count}
                  </div>
                </div>

                <div className="kpi-card highlight">
                  <div className="kpi-label" style={{ color: "var(--gold-primary)" }}>Avg Churn Prob</div>
                  <div className="kpi-value" style={{ color: "var(--gold-primary)" }}>
                    {batchResult.summary.average_churn_probability}%
                  </div>
                </div>
              </div>

              {/* Download CSV button */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)" }}>
                  Batch Predictions Table ({batchResult.predictions.length} records)
                </div>
                <button className="btn-primary" onClick={downloadBatchResultsCsv}>
                  <Download size={15} /> Download Scored Results (CSV)
                </button>
              </div>

              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer ID</th>
                      <th>Contract</th>
                      <th>Monthly Fee</th>
                      <th>Prediction</th>
                      <th>Probability</th>
                      <th>Risk Tier</th>
                      <th>Top Retention Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResult.predictions.slice(0, 50).map((row, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700, fontFamily: "var(--font-mono)", color: "var(--gold-primary)" }}>
                          {row.customer_id}
                        </td>
                        <td>{row.contract}</td>
                        <td>${Number(row.monthly_charges).toFixed(2)}</td>
                        <td>
                          {row.prediction === 1 ? (
                            <span className="badge badge-churn">Churn</span>
                          ) : (
                            <span className="badge badge-retained">No Churn</span>
                          )}
                        </td>
                        <td style={{ fontWeight: 700 }}>{row.churn_probability}%</td>
                        <td>
                          {row.risk_category === "High" ? (
                            <span className="badge badge-high"><ShieldAlert size={11} /> High</span>
                          ) : row.risk_category === "Medium" ? (
                            <span className="badge badge-medium"><AlertTriangle size={11} /> Med</span>
                          ) : (
                            <span className="badge badge-low"><CheckCircle size={11} /> Low</span>
                          )}
                        </td>
                        <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                          {(row.retention_recommendations || [])[0] || "Standard engagement"}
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
