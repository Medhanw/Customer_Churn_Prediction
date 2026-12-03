import { useCallback, useEffect, useRef, useState } from "react";
import {
  UploadCloud,
  Database,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  Table as TableIcon,
  Sliders,
  BrainCircuit,
  FileSpreadsheet,
  Download,
  Sparkles,
  Info,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  uploadDataset,
  getDatasetDetails,
  updateDatasetMapping,
  getDatasetAnalytics,
  getDatasetModelEvaluation,
  checkDatasetModelCompatibility,
  runDatasetBatchPrediction,
  deleteDataset,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import ModelPerformancePanel from "../components/ModelPerformancePanel";

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip">
        {label && <div className="custom-tooltip-title">{label}</div>}
        {payload.map((entry, idx) => (
          <div key={idx} className="custom-tooltip-row">
            <span>{entry.name}:</span>
            <strong>
              {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}
              {entry.unit || ""}
            </strong>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export default function DatasetStudio() {
  const { datasets, refreshDatasets, activeDatasetId, selectActiveDataset } = useAuth();
  const fileInputRef = useRef(null);

  const [dragging, setDragging] = useState(false);
  const [customName, setCustomName] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  const [selectedId, setSelectedId] = useState(null);
  const effectiveSelectedId = selectedId ?? activeDatasetId ?? (datasets[0]?.id || null);
  const [activeSubTab, setActiveSubTab] = useState("analytics"); // analytics | profiling | mapping | model
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [details, setDetails] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  // Interactive dimension selectors
  const [selectedCatCol, setSelectedCatCol] = useState("");
  const [selectedNumCol, setSelectedNumCol] = useState("");

  // Mapping form state
  const [mapForm, setMapForm] = useState({
    name: "",
    customer_id_col: "",
    churn_target_col: "",
    positive_label: "",
    negative_label: "",
    numerical_cols: [],
    categorical_cols: [],
    date_col: "",
  });
  const [savingMap, setSavingMap] = useState(false);
  const [mapMsg, setMapMsg] = useState("");

  // Model compatibility / evaluation / scoring
  const [compatInfo, setCompatInfo] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [batchScoreResult, setBatchScoreResult] = useState(null);
  const [scoringModel, setScoringModel] = useState(false);

  const loadSelectedDataset = useCallback(async (dsId) => {
    if (!dsId) return;
    try {
      const [detRes, anaRes, compRes, evalRes] = await Promise.all([
        getDatasetDetails(dsId, 50),
        getDatasetAnalytics(dsId),
        checkDatasetModelCompatibility(dsId),
        getDatasetModelEvaluation(dsId),
      ]);

      setDetails(detRes.data);
      setAnalytics(anaRes.data);
      setCompatInfo(compRes.data);
      setEvaluation(evalRes.data);

      const m = detRes.data.dataset.mapping || {};
      setMapForm({
        name: detRes.data.dataset.name || "",
        customer_id_col: m.customer_id_col || "",
        churn_target_col: m.churn_target_col || "",
        positive_label: m.positive_label || "",
        negative_label: m.negative_label || "",
        numerical_cols: m.numerical_cols || [],
        categorical_cols: m.categorical_cols || [],
        date_col: m.date_col || "",
      });

      const cats = anaRes.data.categorical_analyses || [];
      setSelectedCatCol(cats.length > 0 ? cats[0].column : "");
      const nums = anaRes.data.numerical_analyses || [];
      setSelectedNumCol(nums.length > 0 ? nums[0].column : "");
    } catch (err) {
      console.error("Failed loading dataset studio details:", err);
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    if (!effectiveSelectedId) return;
    let active = true;
    (async () => {
      if (active) {
        await loadSelectedDataset(effectiveSelectedId);
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveSelectedId, loadSelectedDataset]);

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploadError("");
    setUploadSuccess("");

    const allowed = [".csv", ".xlsx", ".xls"];
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!allowed.includes(ext)) {
      setUploadError(`Unsupported file type '${ext}'. Please upload CSV, XLSX, or XLS.`);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadError("File exceeds the 25 MB limit.");
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const res = await uploadDataset(file, customName.trim() || undefined, (evt) => {
        if (evt.total) {
          setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      });
      const newDs = res.data.dataset;
      setUploadSuccess(`Uploaded '${newDs.name}' (${newDs.row_count.toLocaleString()} rows, ${newDs.column_count} columns).`);
      setCustomName("");
      await refreshDatasets();
      setSelectedId(newDs.id);
      await selectActiveDataset(newDs.id);
      setActiveSubTab("analytics");
    } catch (err) {
      setUploadError(err.response?.data?.detail || "Failed to upload dataset.");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async (dsId, dsName) => {
    if (!window.confirm(`Delete dataset '${dsName}'? This cannot be undone.`)) return;
    try {
      await deleteDataset(dsId);
      await refreshDatasets();
      if (selectedId === dsId) {
        setSelectedId(null);
        setDetails(null);
        setAnalytics(null);
      }
      if (activeDatasetId === dsId) {
        await selectActiveDataset(null);
      }
    } catch (err) {
      setUploadError(err.response?.data?.detail || "Failed to delete dataset.");
    }
  };

  const handleSaveMapping = async (e) => {
    e.preventDefault();
    if (!effectiveSelectedId) return;
    setSavingMap(true);
    setMapMsg("");
    try {
      await updateDatasetMapping(effectiveSelectedId, {
        name: mapForm.name || undefined,
        customer_id_col: mapForm.customer_id_col || null,
        churn_target_col: mapForm.churn_target_col || null,
        positive_label: mapForm.positive_label || null,
        negative_label: mapForm.negative_label || null,
        numerical_cols: mapForm.numerical_cols,
        categorical_cols: mapForm.categorical_cols,
        date_col: mapForm.date_col || null,
      });
      setMapMsg("Column mapping updated and analytics recalculated.");
      await refreshDatasets();
      await loadSelectedDataset(effectiveSelectedId);
    } catch (err) {
      setMapMsg(err.response?.data?.detail || "Failed to update mapping.");
    } finally {
      setSavingMap(false);
    }
  };

  const handleRunTelcoModel = async () => {
    if (!effectiveSelectedId) return;
    setScoringModel(true);
    try {
      const res = await runDatasetBatchPrediction(effectiveSelectedId);
      setBatchScoreResult(res.data);
    } catch (err) {
      setUploadError(err.response?.data?.detail?.message || err.response?.data?.detail || "Model scoring failed.");
    } finally {
      setScoringModel(false);
    }
  };

  const downloadBatchCsv = () => {
    if (!batchScoreResult?.predictions) return;
    const header = "customer_id,prediction_label,churn_probability,risk_category,retention_recommendations\n";
    const rows = batchScoreResult.predictions
      .map(
        (p) =>
          `"${p.customer_id}","${p.prediction_label}",${p.churn_probability},"${p.risk_category}","${(p.retention_recommendations || []).join("; ")}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `retainly_scored_${details?.dataset?.name || "dataset"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentCatObj = analytics?.categorical_analyses?.find((c) => c.column === selectedCatCol);
  const currentNumObj = analytics?.numerical_analyses?.find((n) => n.column === selectedNumCol);
  const allCols = details?.preview?.columns || [];

  // Target column unique values for positive/negative label pickers
  const targetSampleValues = (() => {
    if (!mapForm.churn_target_col || !details?.profile?.columns) return [];
    const colProf = details.profile.columns.find((c) => c.name === mapForm.churn_target_col);
    if (!colProf) return [];
    if (colProf.top_values) return colProf.top_values.map((v) => v.value);
    return colProf.sample_values || [];
  })();

  return (
    <div className="page-content">
      {/* Top Upload & Datasets Switcher Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1.15fr 0.85fr", gap: 20, marginBottom: 24 }} className="charts-grid-2">
        {/* Upload Panel */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">
                <UploadCloud size={18} color="var(--royal)" /> Upload Customer Dataset
              </div>
              <div className="card-subtitle">
                Supports CSV, XLSX, and XLS up to 25 MB. Stored privately under your user account.
              </div>
            </div>
            <span className="badge badge-blue">Dynamic Profiling</span>
          </div>

          {uploadError && (
            <div className="alert alert-error">
              <AlertTriangle size={16} /> <span>{uploadError}</span>
            </div>
          )}
          {uploadSuccess && (
            <div className="alert alert-success">
              <CheckCircle2 size={16} /> <span>{uploadSuccess}</span>
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 12 }}>
            <label className="form-label">Dataset Display Name (Optional)</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g., Q4 SaaS Customer Cohort"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
          </div>

          <div
            className={`upload-dropzone ${dragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.[0]) handleFileUpload(e.dataTransfer.files[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              style={{ display: "none" }}
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
            <FileSpreadsheet size={34} color="var(--royal)" style={{ marginBottom: 8 }} />
            <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--navy)" }}>
              {uploading ? `Uploading & Profiling... ${uploadProgress}%` : "Drag & drop your CSV or Excel file here"}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 4 }}>
              or click to browse from your computer
            </div>
            {uploading && (
              <div style={{ width: "65%", height: 6, background: "#D3E3FA", borderRadius: 4, margin: "12px auto 0", overflow: "hidden" }}>
                <div style={{ width: `${uploadProgress}%`, height: "100%", background: "var(--royal)", transition: "width 0.2s" }} />
              </div>
            )}
          </div>
        </div>

        {/* Saved Datasets List */}
        <div className="card" style={{ display: "flex", flexDirection: "column" }}>
          <div className="card-header">
            <div>
              <div className="card-title">
                <Database size={18} color="var(--royal)" /> My Uploaded Datasets ({datasets.length})
              </div>
              <div className="card-subtitle">
                Switch between your isolated datasets or activate one workspace-wide
              </div>
            </div>
          </div>

          {datasets.length === 0 ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", color: "var(--text-muted)" }}>
              <Database size={30} style={{ marginBottom: 8, opacity: 0.6 }} />
              <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--navy)" }}>No custom datasets uploaded yet</div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>Upload a CSV or Excel file on the left to profile and analyze it.</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 265, overflowY: "auto" }}>
              {datasets.map((ds) => {
                const isSelected = effectiveSelectedId === ds.id;
                const isActiveWorkspace = activeDatasetId === ds.id;
                return (
                  <div
                    key={ds.id}
                    onClick={() => setSelectedId(ds.id)}
                    style={{
                      border: `1px solid ${isSelected ? "var(--royal)" : "var(--border-light)"}`,
                      background: isSelected ? "var(--bg-soft-blue)" : "var(--bg-page)",
                      borderRadius: 8,
                      padding: 12,
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--navy)", display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        <span>{ds.name}</span>
                        {isActiveWorkspace && <span className="badge badge-gold">Workspace Active</span>}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                        {ds.row_count.toLocaleString()} rows &bull; {ds.column_count} cols &bull; {ds.file_type.toUpperCase()}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      {!isActiveWorkspace && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: "5px 9px", fontSize: 11 }}
                          onClick={() => selectActiveDataset(ds.id)}
                        >
                          Use Globally
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-danger-outline"
                        style={{ padding: "5px 8px" }}
                        onClick={() => handleDelete(ds.id, ds.name)}
                        title="Delete dataset"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Selected Dataset Studio Workspace */}
      {effectiveSelectedId && (
        <div>
          {/* Sub-Tab Bar */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 20, borderBottom: "1px solid var(--border-light)", paddingBottom: 14 }}>
            <button
              type="button"
              className={activeSubTab === "analytics" ? "btn-primary" : "btn-secondary"}
              onClick={() => setActiveSubTab("analytics")}
            >
              <BarChart3 size={15} /> Dynamic Analytics Dashboard
            </button>
            <button
              type="button"
              className={activeSubTab === "profiling" ? "btn-primary" : "btn-secondary"}
              onClick={() => setActiveSubTab("profiling")}
            >
              <TableIcon size={15} /> Profiling &amp; Preview
            </button>
            <button
              type="button"
              className={activeSubTab === "mapping" ? "btn-primary" : "btn-secondary"}
              onClick={() => setActiveSubTab("mapping")}
            >
              <Sliders size={15} /> Column Mapping
            </button>
            <button
              type="button"
              className={activeSubTab === "model" ? "btn-primary" : "btn-secondary"}
              onClick={() => setActiveSubTab("model")}
            >
              <BrainCircuit size={15} /> Model Performance &amp; Scoring
            </button>
          </div>

          {loadingDetails ? (
            <div className="card" style={{ textAlign: "center", padding: 48, color: "var(--text-muted)" }}>
              Profiling dataset and calculating dynamic analytics...
            </div>
          ) : activeSubTab === "analytics" && analytics ? (
            <div>
              {/* Quality Warnings */}
              {analytics.quality_warnings?.length > 0 && (
                <div className="alert alert-warning" style={{ flexDirection: "column", gap: 4 }}>
                  <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                    <AlertTriangle size={15} /> Dataset Diagnostics
                  </div>
                  {analytics.quality_warnings.map((w, idx) => (
                    <div key={idx} style={{ fontSize: 12.5 }}>&bull; {w.message}</div>
                  ))}
                </div>
              )}

              {/* Dynamic KPIs */}
              <div className="kpi-grid-4">
                <div className="kpi-card">
                  <div className="kpi-label">Total Records</div>
                  <div className="kpi-value">{analytics.kpis.total_customers.toLocaleString()}</div>
                  <div className="kpi-desc">{analytics.dataset.column_count} columns profiled</div>
                </div>

                {analytics.kpis.has_churn_target ? (
                  <>
                    <div className="kpi-card">
                      <div className="kpi-label">Retained</div>
                      <div className="kpi-value" style={{ color: "var(--success)" }}>
                        {analytics.kpis.active_customers.toLocaleString()}
                      </div>
                      <div className="kpi-desc">{analytics.kpis.retention_rate}% retention rate</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Churned</div>
                      <div className="kpi-value" style={{ color: "var(--danger)" }}>
                        {analytics.kpis.churned_customers.toLocaleString()}
                      </div>
                      <div className="kpi-desc">Target: {analytics.dataset.mapping?.churn_target_col}</div>
                    </div>
                    <div className="kpi-card accent">
                      <div className="kpi-label">Observed Churn Rate</div>
                      <div className="kpi-value">{analytics.kpis.churn_rate}%</div>
                      <div className="kpi-desc">Calculated directly from mapped label</div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="kpi-card">
                      <div className="kpi-label">Missing Data</div>
                      <div className="kpi-value">{analytics.kpis.missing_percentage}%</div>
                      <div className="kpi-desc">Across all cells</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Duplicate Rows</div>
                      <div className="kpi-value">{analytics.kpis.duplicate_count}</div>
                      <div className="kpi-desc">Exact row matches</div>
                    </div>
                    <div className="kpi-card accent">
                      <div className="kpi-label">Mode</div>
                      <div className="kpi-value" style={{ fontSize: 18 }}>Exploratory</div>
                      <div className="kpi-desc">Map a churn column to compute rates</div>
                    </div>
                  </>
                )}
              </div>

              {/* Charts Row */}
              <div className="charts-grid-2" style={{ marginTop: 18 }}>
                {/* Churn Donut OR Exploratory Summary */}
                <div className="card">
                  <div className="card-header">
                    <div>
                      <div className="card-title">
                        {analytics.kpis.has_churn_target ? "Churn vs. Retention Distribution" : "Column Type Composition"}
                      </div>
                      <div className="card-subtitle">
                        {analytics.kpis.has_churn_target
                          ? `Target column: ${analytics.dataset.mapping?.churn_target_col}`
                          : "Numerical vs. Categorical feature split"}
                      </div>
                    </div>
                  </div>
                  <div className="chart-container">
                    {analytics.kpis.has_churn_target && analytics.churn_distribution.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={analytics.churn_distribution} cx="50%" cy="50%" innerRadius={64} outerRadius={96} paddingAngle={4} dataKey="value">
                            <Cell fill="#123B68" />
                            <Cell fill="#FFC928" />
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: "Numerical", value: analytics.numerical_analyses.length },
                              { name: "Categorical", value: analytics.categorical_analyses.length },
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={90}
                            dataKey="value"
                          >
                            <Cell fill="#3478F6" />
                            <Cell fill="#FFC928" />
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* Interactive Categorical Dimension Chart */}
                <div className="card">
                  <div className="card-header">
                    <div>
                      <div className="card-title">Categorical Segment Analysis</div>
                      <div className="card-subtitle">Select any categorical feature to compare volumes &amp; churn rates</div>
                    </div>
                    {analytics.categorical_analyses.length > 0 && (
                      <select
                        className="filter-select"
                        value={selectedCatCol}
                        onChange={(e) => setSelectedCatCol(e.target.value)}
                      >
                        {analytics.categorical_analyses.map((c) => (
                          <option key={c.column} value={c.column}>
                            {c.column}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="chart-container">
                    {currentCatObj ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={currentCatObj.categories} margin={{ top: 10, right: 16, left: -10, bottom: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                          <XAxis dataKey="category" stroke="#6B7280" fontSize={11} />
                          <YAxis stroke="#6B7280" fontSize={11} />
                          <Tooltip content={<CustomTooltip />} />
                          <Legend />
                          {analytics.kpis.has_churn_target ? (
                            <>
                              <Bar dataKey="retained" name="Retained" fill="#123B68" radius={[4, 4, 0, 0]} />
                              <Bar dataKey="churned" name="Churned" fill="#FFC928" radius={[4, 4, 0, 0]} />
                            </>
                          ) : (
                            <Bar dataKey="total" name="Record Count" fill="#3478F6" radius={[4, 4, 0, 0]} />
                          )}
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", fontSize: 13 }}>
                        No categorical columns with 2–15 unique values available.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Numerical Distribution + Comparison */}
              {analytics.numerical_analyses.length > 0 && (
                <div className="card" style={{ marginBottom: 22 }}>
                  <div className="card-header">
                    <div>
                      <div className="card-title">Numerical Distribution &amp; Cohort Comparison</div>
                      <div className="card-subtitle">Histogram distribution and statistical comparison across outcomes</div>
                    </div>
                    <select
                      className="filter-select"
                      value={selectedNumCol}
                      onChange={(e) => setSelectedNumCol(e.target.value)}
                    >
                      {analytics.numerical_analyses.map((n) => (
                        <option key={n.column} value={n.column}>
                          {n.column}
                        </option>
                      ))}
                    </select>
                  </div>

                  {currentNumObj && (
                    <div style={{ display: "grid", gridTemplateColumns: "1.4fr 0.6fr", gap: 20 }} className="charts-grid-2">
                      <div className="chart-container">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={currentNumObj.histogram}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                            <XAxis dataKey="range" stroke="#6B7280" fontSize={10.5} />
                            <YAxis stroke="#6B7280" fontSize={11} />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend />
                            {analytics.kpis.has_churn_target ? (
                              <>
                                <Bar dataKey="retained" name="Retained" stackId="a" fill="#3478F6" />
                                <Bar dataKey="churned" name="Churned" stackId="a" fill="#FFC928" />
                              </>
                            ) : (
                              <Bar dataKey="count" name="Frequency" fill="#3478F6" radius={[4, 4, 0, 0]} />
                            )}
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 10, justifyContent: "center" }}>
                        <div style={{ background: "var(--bg-page)", padding: 14, borderRadius: 8, border: "1px solid var(--border-light)" }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>Overall Summary ({currentNumObj.column})</div>
                          <div style={{ fontSize: 13, marginTop: 6, color: "var(--navy)" }}>
                            Mean: <strong>{currentNumObj.stats.mean}</strong> &bull; Median: <strong>{currentNumObj.stats.median}</strong>
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                            Min: {currentNumObj.stats.min} | IQR: {currentNumObj.stats.q25}–{currentNumObj.stats.q75} | Max: {currentNumObj.stats.max}
                          </div>
                        </div>

                        {currentNumObj.comparison && (
                          <div style={{ background: "var(--bg-soft-blue)", padding: 14, borderRadius: 8, border: "1px solid #C8DEFF" }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--navy)", textTransform: "uppercase" }}>Churned vs. Retained Mean</div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                              <div>
                                <div style={{ fontSize: 11, color: "var(--danger)", fontWeight: 600 }}>Churned Mean</div>
                                <div style={{ fontSize: 18, fontWeight: 800, color: "var(--danger)" }}>{currentNumObj.comparison.churned_mean ?? "N/A"}</div>
                              </div>
                              <div>
                                <div style={{ fontSize: 11, color: "var(--success)", fontWeight: 600 }}>Retained Mean</div>
                                <div style={{ fontSize: 18, fontWeight: 800, color: "var(--success)" }}>{currentNumObj.comparison.retained_mean ?? "N/A"}</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Dynamic Insights */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">
                      <Sparkles size={17} color="var(--royal)" /> Automated Business Observations
                    </div>
                    <div className="card-subtitle">
                      Derived strictly from observed statistics in {analytics.dataset.name} (associations do not imply causation)
                    </div>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 14 }}>
                  {analytics.insights.map((ins) => (
                    <div key={ins.id} style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 8, padding: 15 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                        <strong style={{ fontSize: 13.5, color: "var(--navy)" }}>{ins.title}</strong>
                        <span className={`badge ${ins.severity === "Critical" ? "badge-high" : ins.severity === "High" ? "badge-medium" : "badge-blue"}`}>
                          {ins.severity}
                        </span>
                      </div>
                      <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 8 }}>{ins.finding}</p>
                      <div style={{ fontSize: 12, color: "var(--navy)", background: "#FFFFFF", padding: 9, borderRadius: 6, border: "1px solid var(--border-light)" }}>
                        <strong>Suggested Action:</strong> {ins.action}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : activeSubTab === "profiling" && details ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {/* Schema Profiling Table */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">Column Schema &amp; Statistical Profile</div>
                    <div className="card-subtitle">{details.dataset.row_count.toLocaleString()} rows &bull; {details.dataset.column_count} columns &bull; {details.dataset.missing_percentage}% missing</div>
                  </div>
                </div>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Column</th>
                        <th>Type</th>
                        <th>Missing</th>
                        <th>Unique</th>
                        <th>Summary / Top Values</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(details.profile?.columns || []).map((col) => (
                        <tr key={col.name}>
                          <td style={{ fontWeight: 700, color: "var(--navy)" }}>{col.name}</td>
                          <td>
                            <span className={`badge ${col.inferred_type === "numerical" ? "badge-blue" : "badge-navy"}`}>
                              {col.inferred_type}
                            </span>
                          </td>
                          <td>{col.missing_count} ({col.missing_pct}%)</td>
                          <td>{col.unique_count}</td>
                          <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                            {col.stats
                              ? `Mean: ${col.stats.mean} | Median: ${col.stats.median} | Min/Max: ${col.stats.min}–${col.stats.max}`
                              : (col.top_values || []).slice(0, 3).map((v) => `${v.value} (${v.count})`).join(", ")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Dataset Preview Table */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">Data Preview (First {details.preview?.preview_count} Rows)</div>
                  </div>
                </div>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {(details.preview?.columns || []).map((col) => (
                          <th key={col}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(details.preview?.rows || []).map((r, idx) => (
                        <tr key={idx}>
                          {(details.preview?.columns || []).map((col) => (
                            <td key={col}>{r[col] === null || r[col] === undefined ? <span style={{ color: "var(--text-muted)" }}>null</span> : String(r[col])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeSubTab === "mapping" && details ? (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Dynamic Column Mapping &amp; Target Configuration</div>
                  <div className="card-subtitle">
                    Detection confidence: <strong>{details.dataset.mapping?.detection_confidence || "none"}</strong>. Confirm or adjust columns below.
                  </div>
                </div>
              </div>

              {mapMsg && (
                <div className="alert alert-info">
                  <Info size={16} /> <span>{mapMsg}</span>
                </div>
              )}

              <form onSubmit={handleSaveMapping} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Dataset Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={mapForm.name}
                    onChange={(e) => setMapForm((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Customer ID Column</label>
                  <select
                    className="form-select"
                    value={mapForm.customer_id_col}
                    onChange={(e) => setMapForm((p) => ({ ...p, customer_id_col: e.target.value }))}
                  >
                    <option value="">None / Auto-Index</option>
                    {allCols.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Churn Target Column</label>
                  <select
                    className="form-select"
                    value={mapForm.churn_target_col}
                    onChange={(e) => setMapForm((p) => ({ ...p, churn_target_col: e.target.value, positive_label: "", negative_label: "" }))}
                  >
                    <option value="">None (Exploratory Only)</option>
                    {allCols.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Positive Churn Label</label>
                  {targetSampleValues.length > 0 ? (
                    <select
                      className="form-select"
                      value={mapForm.positive_label}
                      onChange={(e) => setMapForm((p) => ({ ...p, positive_label: e.target.value }))}
                      disabled={!mapForm.churn_target_col}
                    >
                      <option value="">Select value...</option>
                      {targetSampleValues.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  ) : (
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g., Yes or 1"
                      value={mapForm.positive_label}
                      onChange={(e) => setMapForm((p) => ({ ...p, positive_label: e.target.value }))}
                      disabled={!mapForm.churn_target_col}
                    />
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Negative Retained Label</label>
                  {targetSampleValues.length > 0 ? (
                    <select
                      className="form-select"
                      value={mapForm.negative_label}
                      onChange={(e) => setMapForm((p) => ({ ...p, negative_label: e.target.value }))}
                      disabled={!mapForm.churn_target_col}
                    >
                      <option value="">Select value...</option>
                      {targetSampleValues.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  ) : (
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g., No or 0"
                      value={mapForm.negative_label}
                      onChange={(e) => setMapForm((p) => ({ ...p, negative_label: e.target.value }))}
                      disabled={!mapForm.churn_target_col}
                    />
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Optional Date Column</label>
                  <select
                    className="form-select"
                    value={mapForm.date_col}
                    onChange={(e) => setMapForm((p) => ({ ...p, date_col: e.target.value }))}
                  >
                    <option value="">None</option>
                    {allCols.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                  <button type="submit" className="btn-primary" disabled={savingMap}>
                    {savingMap ? "Saving Mapping..." : "Save Column Mapping & Re-Analyze"}
                  </button>
                </div>
              </form>
            </div>
          ) : activeSubTab === "model" && compatInfo ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <ModelPerformancePanel evaluation={evaluation || analytics?.model_evaluation} />

              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">Schema Compatibility &amp; Batch Scoring</div>
                    <div className="card-subtitle">
                      Checks whether this uploaded dataset contains the exact 19 raw features required by the trained Gradient Boosting pipeline.
                    </div>
                  </div>
                  <span className={`badge ${compatInfo.is_compatible ? "badge-low" : "badge-medium"}`}>
                    {compatInfo.is_compatible ? "Compatible" : "Schema Different"}
                  </span>
                </div>

                <div className={`alert ${compatInfo.is_compatible ? "alert-success" : "alert-info"}`}>
                  <Info size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <div>{compatInfo.message}</div>
                    {!compatInfo.is_compatible && (
                      <div style={{ marginTop: 6, fontSize: 12 }}>
                        You can still use <strong>Dynamic Analytics Dashboard</strong>, <strong>Customer Directory</strong>, and <strong>PDF/CSV Reports</strong> on this dataset—the trained ML pipeline is intentionally not applied blindly to incompatible schemas.
                      </div>
                    )}
                  </div>
                </div>

                {compatInfo.is_compatible && (
                  <div>
                    <button type="button" className="btn-primary" onClick={handleRunTelcoModel} disabled={scoringModel}>
                      <BrainCircuit size={16} />
                      {scoringModel ? "Scoring Dataset..." : "Generate Predictions for Dataset Rows"}
                    </button>

                    {batchScoreResult && (
                      <div style={{ marginTop: 20 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--navy)" }}>
                            Scored {batchScoreResult.summary.valid_records} valid records ({batchScoreResult.summary.invalid_records} invalid) &bull; Avg Predicted Churn Prob: {batchScoreResult.summary.average_churn_probability}%
                          </div>
                          <button type="button" className="btn-secondary" onClick={downloadBatchCsv}>
                            <Download size={14} /> Download Scored CSV
                          </button>
                        </div>
                        <div className="table-wrapper">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>Customer ID</th>
                                <th>Predicted Label</th>
                                <th>Churn Probability</th>
                                <th>Risk Tier</th>
                                <th>Top Suggested Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {batchScoreResult.predictions.slice(0, 25).map((p, idx) => (
                                <tr key={idx}>
                                  <td style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>{p.customer_id}</td>
                                  <td>{p.prediction_label}</td>
                                  <td>{p.churn_probability}%</td>
                                  <td>
                                    <span className={`badge badge-${p.risk_category.toLowerCase()}`}>{p.risk_category}</span>
                                  </td>
                                  <td style={{ fontSize: 12 }}>{p.retention_recommendations?.[0] || "—"}</td>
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
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
