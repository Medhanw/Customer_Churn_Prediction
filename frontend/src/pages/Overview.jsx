import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  TrendingUp,
  UploadCloud,
  Database,
  PieChart as PieIcon,
  BrainCircuit,
  Lightbulb,
  FileText,
  ArrowRight,
  Home,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Sparkles,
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
import { getDatasetAnalytics } from "../api/client";
import { useAuth } from "../context/AuthContext";
import ModelPerformancePanel from "../components/ModelPerformancePanel";

const platformCards = [
  {
    icon: Database,
    title: "Dataset Intelligence",
    desc: "Upload CSV and Excel customer datasets. Automatically inspect schema, missing values, and duplicates.",
  },
  {
    icon: PieIcon,
    title: "Customer Analytics",
    desc: "Explore customer segments and discover behavioural patterns across categories and numerical metrics.",
  },
  {
    icon: BrainCircuit,
    title: "Predictive Intelligence",
    desc: "Estimate customer churn risk and evaluate ML model performance dynamically on compatible labeled datasets.",
  },
  {
    icon: Lightbulb,
    title: "Business Insights",
    desc: "Discover observed attrition drivers and retention opportunities grounded in your dataset.",
  },
  {
    icon: FileText,
    title: "Automated Reports",
    desc: "Generate downloadable PDF executive audits and CSV exports tailored to your selected dataset.",
  },
];

const gettingStartedSteps = [
  { num: "1", title: "Step 1 — Upload your dataset", desc: "Import a CSV, XLSX, or XLS customer file in Dataset Studio." },
  { num: "2", title: "Step 2 — Review data quality and configure columns", desc: "Inspect profiling diagnostics and confirm your churn target mapping." },
  { num: "3", title: "Step 3 — Explore analytics and visualizations", desc: "Inspect segment charts, directory records, and numerical comparisons." },
  { num: "4", title: "Step 4 — Evaluate model performance where supported", desc: "Review accuracy, precision, recall, F1, ROC-AUC, and confusion matrix." },
  { num: "5", title: "Step 5 — Generate reports and business insights", desc: "Download PDF audits, CSV summaries, and retention recommendations." },
];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip">
        {label && <div className="custom-tooltip-title">{label}</div>}
        {payload.map((entry, index) => (
          <div key={`item-${index}`} className="custom-tooltip-row">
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

export default function Overview() {
  const { apiStatus, verifyApiHealth, activeDatasetId, activeDataset, datasets, selectActiveDataset } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dynamicData, setDynamicData] = useState(null);
  const [selectedCatCol, setSelectedCatCol] = useState("");
  const [selectedNumCol, setSelectedNumCol] = useState("");

  const fetchDatasetOverview = useCallback(async (dsId) => {
    if (!dsId) {
      setDynamicData(null);
      setError(null);
      setLoading(false);
      return;
    }
    try {
      const res = await getDatasetAnalytics(dsId);
      setDynamicData(res.data);
      const cats = res.data?.categorical_analyses || [];
      setSelectedCatCol(cats.length > 0 ? cats[0].column : "");
      const nums = res.data?.numerical_analyses || [];
      setSelectedNumCol(nums.length > 0 ? nums[0].column : "");
      setError(null);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load analytics for the selected dataset.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) {
        await fetchDatasetOverview(activeDatasetId);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeDatasetId, fetchDatasetOverview]);

  // =========================================================================
  // WELCOME DASHBOARD (When NO dataset is selected)
  // =========================================================================
  if (!activeDatasetId) {
    return (
      <div className="page-content">
        {/* A. Welcome Hero Section */}
        <div
          className="card"
          style={{
            background: "linear-gradient(135deg, #EAF3FF 0%, #FFFFFF 70%)",
            borderColor: "#C8DEFF",
            padding: "32px 30px",
            marginBottom: 24,
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1.15fr 0.85fr", gap: 28, alignItems: "center" }} className="charts-grid-2">
            <div>
              <span className="badge badge-gold" style={{ marginBottom: 12 }}>
                <Sparkles size={12} /> Retainly • Turn Customer Data Into Intelligence
              </span>
              <h2 style={{ fontSize: 30, fontWeight: 800, color: "var(--navy)", letterSpacing: "-0.6px", lineHeight: 1.15 }}>
                Welcome to Retainly
              </h2>
              <div style={{ fontSize: 16.5, fontWeight: 700, color: "var(--royal)", marginTop: 6 }}>
                Transform customer data into actionable intelligence.
              </div>
              <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 12, maxWidth: 560, lineHeight: 1.65 }}>
                Upload your customer dataset, explore behavioural patterns, evaluate churn risk, and generate meaningful business insights from your data.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 22 }}>
                <Link to="/app/dataset-studio" className="btn-primary" style={{ padding: "11px 20px" }}>
                  <UploadCloud size={16} /> Upload New Dataset
                </Link>
                <a href="#platform-features" className="btn-secondary" style={{ padding: "11px 18px" }}>
                  Explore Platform Features
                </a>
              </div>
            </div>

            {/* Clean Analytics Theme Illustration */}
            <div style={{ background: "#FFFFFF", borderRadius: 14, border: "1px solid #D6E4FA", padding: 18, boxShadow: "var(--shadow-sm)" }}>
              <svg viewBox="0 0 380 190" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="Retainly Analytics Workspace Graphic">
                <rect x="4" y="4" width="112" height="54" rx="8" fill="#F5F7FA" stroke="#E5EAF2" />
                <text x="16" y="24" fill="#6B7280" fontSize="9.5" fontWeight="600">STEP 1</text>
                <text x="16" y="44" fill="#123B68" fontSize="13" fontWeight="700">Upload Data</text>

                <rect x="134" y="4" width="112" height="54" rx="8" fill="#EAF3FF" stroke="#C5DCFE" />
                <text x="146" y="24" fill="#3478F6" fontSize="9.5" fontWeight="600">STEP 2</text>
                <text x="146" y="44" fill="#123B68" fontSize="13" fontWeight="700">Profile &amp; Map</text>

                <rect x="264" y="4" width="112" height="54" rx="8" fill="#FFF7DB" stroke="#F5D776" />
                <text x="276" y="24" fill="#8F6800" fontSize="9.5" fontWeight="600">STEP 3</text>
                <text x="276" y="44" fill="#123B68" fontSize="13" fontWeight="700">Insights &amp; PDF</text>

                <rect x="4" y="74" width="372" height="110" rx="10" fill="#123B68" />
                <text x="20" y="98" fill="#FFFFFF" fontSize="11.5" fontWeight="700">Isolated Customer Intelligence Workspace</text>
                <path d="M24 156 L84 134 L144 142 L204 116 L264 126 L348 98" stroke="#FFC928" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="84" cy="134" r="4" fill="#3478F6" stroke="#FFFFFF" strokeWidth="1.5" />
                <circle cx="204" cy="116" r="4" fill="#3478F6" stroke="#FFFFFF" strokeWidth="1.5" />
                <circle cx="348" cy="98" r="4.5" fill="#FFC928" stroke="#FFFFFF" strokeWidth="1.5" />
                <text x="20" y="173" fill="#CBD5E1" fontSize="9.5">Ready for your CSV or Excel dataset — no sample data preloaded</text>
              </svg>
            </div>
          </div>
        </div>

        {/* B. Platform Overview Cards (5 Feature Introduction Cards) */}
        <div id="platform-features" style={{ marginBottom: 24 }}>
          <div style={{ marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: "var(--navy)" }}>Platform Overview</h3>
            <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Core capabilities unlocked once you upload and analyse a dataset</p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            {platformCards.map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="card" style={{ padding: 18 }}>
                  <div className="feature-icon-box" style={{ width: 38, height: 38, marginBottom: 12 }}>
                    <Icon size={19} />
                  </div>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
                    {card.title}
                  </div>
                  <p style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* C. Getting Started 5-Step Workflow */}
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <div>
              <div className="card-title">Getting Started Workflow</div>
              <div className="card-subtitle">Follow these five steps to turn your raw customer records into insights</div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            {gettingStartedSteps.map((s) => (
              <div key={s.num} style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 8, padding: 14 }}>
                <span className="badge badge-blue" style={{ marginBottom: 8 }}>Step {s.num}</span>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)", marginBottom: 4 }}>{s.title}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* D. Recent Datasets (Strictly owned by authenticated user) */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">
                <Database size={17} color="var(--royal)" /> Recent Datasets
              </div>
              <div className="card-subtitle">Datasets uploaded to your Retainly account</div>
            </div>
            <Link to="/app/dataset-studio" className="btn-secondary" style={{ padding: "6px 12px", fontSize: 12 }}>
              Manage in Dataset Studio
            </Link>
          </div>

          {datasets.length === 0 ? (
            <div style={{ textAlign: "center", padding: "32px 16px", background: "var(--bg-page)", borderRadius: 10, border: "1px dashed var(--border-medium)" }}>
              <Database size={28} color="var(--royal)" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--navy)" }}>
                No datasets yet. Upload your first customer dataset to get started.
              </div>
              <div style={{ marginTop: 14 }}>
                <Link to="/app/dataset-studio" className="btn-primary" style={{ fontSize: 13 }}>
                  <UploadCloud size={15} /> Upload Dataset
                </Link>
              </div>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dataset Name</th>
                    <th>Upload Date</th>
                    <th>Record Count</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {datasets.map((ds) => (
                    <tr key={ds.id}>
                      <td style={{ fontWeight: 700, color: "var(--navy)" }}>{ds.name}</td>
                      <td style={{ color: "var(--text-secondary)" }}>{new Date(ds.created_at).toLocaleString()}</td>
                      <td>{ds.row_count.toLocaleString()} rows &bull; {ds.column_count} cols</td>
                      <td>
                        <span className={`badge ${ds.processing_status === "failed" ? "badge-high" : "badge-low"}`}>
                          <CheckCircle2 size={11} /> {ds.processing_status || "processed"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: "5px 12px", fontSize: 12 }}
                          onClick={() => selectActiveDataset(ds.id)}
                        >
                          Open Dataset <ArrowRight size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // SELECTED DATASET DASHBOARD
  // =========================================================================
  const kpis = dynamicData?.kpis;
  const currentCatObj = dynamicData?.categorical_analyses?.find((c) => c.column === selectedCatCol);
  const currentNumObj = dynamicData?.numerical_analyses?.find((n) => n.column === selectedNumCol);

  return (
    <div className="page-content">
      {(apiStatus === "Offline" || error) && (
        <div className="alert alert-error" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <AlertTriangle size={18} />
            <span>{error || "Backend API is unreachable."}</span>
          </div>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "5px 12px", fontSize: 12 }}
            onClick={() => {
              verifyApiHealth();
              setLoading(true);
              fetchDatasetOverview(activeDatasetId);
            }}
          >
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      {/* Selected Dataset Header Bar */}
      <div className="card" style={{ marginBottom: 20, background: "var(--bg-soft-blue)", borderColor: "#C8DEFF", padding: "14px 18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "var(--navy)", display: "flex", alignItems: "center", gap: 8 }}>
              <Database size={17} color="var(--royal)" />
              {activeDataset?.name || dynamicData?.dataset?.name || "Selected Dataset"}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
              {(activeDataset?.row_count ?? kpis?.total_customers ?? 0).toLocaleString()} records &bull; Status: <strong>{activeDataset?.processing_status || "processed"}</strong>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn-secondary" style={{ padding: "7px 12px", fontSize: 12 }} onClick={() => selectActiveDataset(null)}>
              <Home size={13} /> Welcome Home
            </button>
            <Link to="/app/assistant" className="btn-gold" style={{ padding: "7px 14px", fontSize: 12 }}>
              <Sparkles size={13} /> Ask Retainly AI
            </Link>
            <Link to="/app/dataset-studio" className="btn-primary" style={{ padding: "7px 14px", fontSize: 12 }}>
              Open Dataset Studio
            </Link>
          </div>
        </div>
      </div>

      {loading || !dynamicData ? (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
          Loading dataset intelligence...
        </div>
      ) : (
        <>
          {/* Dataset KPIs */}
          <div className="kpi-grid-4">
            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Total Records</span>
                <div className="kpi-icon-wrap"><Users size={16} /></div>
              </div>
              <div className="kpi-value">{kpis.total_customers.toLocaleString()}</div>
              <div className="kpi-desc">{dynamicData.dataset.column_count} profiled columns</div>
            </div>

            {kpis.has_churn_target ? (
              <>
                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Retained</span>
                    <div className="kpi-icon-wrap" style={{ color: "var(--success)", background: "var(--success-soft)" }}><UserCheck size={16} /></div>
                  </div>
                  <div className="kpi-value">{kpis.active_customers.toLocaleString()}</div>
                  <div className="kpi-desc">{kpis.retention_rate}% retention rate</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Churned</span>
                    <div className="kpi-icon-wrap" style={{ color: "var(--danger)", background: "var(--danger-soft)" }}><UserX size={16} /></div>
                  </div>
                  <div className="kpi-value">{kpis.churned_customers.toLocaleString()}</div>
                  <div className="kpi-desc">Target: {dynamicData.dataset.mapping?.churn_target_col}</div>
                </div>

                <div className="kpi-card accent">
                  <div className="kpi-top">
                    <span className="kpi-label">Observed Churn Rate</span>
                    <div className="kpi-icon-wrap" style={{ background: "var(--gold-soft)", color: "#8F6800" }}><TrendingUp size={16} /></div>
                  </div>
                  <div className="kpi-value">{kpis.churn_rate}%</div>
                  <div className="kpi-desc">Missing: {kpis.missing_percentage}% &bull; Dupes: {kpis.duplicate_count}</div>
                </div>
              </>
            ) : (
              <>
                <div className="kpi-card">
                  <div className="kpi-top"><span className="kpi-label">Missing Data</span></div>
                  <div className="kpi-value">{kpis.missing_percentage}%</div>
                  <div className="kpi-desc">Across dataset cells</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-top"><span className="kpi-label">Duplicate Rows</span></div>
                  <div className="kpi-value">{kpis.duplicate_count}</div>
                  <div className="kpi-desc">Exact row matches</div>
                </div>
                <div className="kpi-card accent">
                  <div className="kpi-top"><span className="kpi-label">Analysis Mode</span></div>
                  <div className="kpi-value" style={{ fontSize: 19 }}>Exploratory</div>
                  <div className="kpi-desc">No churn target mapped</div>
                </div>
              </>
            )}
          </div>

          {/* Dataset Charts */}
          <div className="charts-grid-2" style={{ marginTop: 18 }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    {kpis.has_churn_target ? "Customer Churn Distribution" : "Feature Type Breakdown"}
                  </div>
                  <div className="card-subtitle">
                    {kpis.has_churn_target ? `Actual labels in ${dynamicData.dataset.name}` : "Numerical vs. categorical features"}
                  </div>
                </div>
              </div>
              <div className="chart-container">
                {kpis.has_churn_target && dynamicData.churn_distribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={dynamicData.churn_distribution} cx="50%" cy="50%" innerRadius={64} outerRadius={96} paddingAngle={4} dataKey="value">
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
                          { name: "Numerical", value: dynamicData.numerical_analyses.length },
                          { name: "Categorical", value: dynamicData.categorical_analyses.length },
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

            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Segment Comparison</div>
                  <div className="card-subtitle">Inspect category distributions across features</div>
                </div>
                {dynamicData.categorical_analyses?.length > 0 && (
                  <select className="filter-select" value={selectedCatCol} onChange={(e) => setSelectedCatCol(e.target.value)}>
                    {dynamicData.categorical_analyses.map((c) => (
                      <option key={c.column} value={c.column}>{c.column}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="chart-container">
                {currentCatObj ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={currentCatObj.categories}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                      <XAxis dataKey="category" stroke="#6B7280" fontSize={11} />
                      <YAxis stroke="#6B7280" fontSize={11} />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend />
                      {kpis.has_churn_target ? (
                        <>
                          <Bar dataKey="retained" name="Retained" fill="#3478F6" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="churned" name="Churned" fill="#FFC928" radius={[4, 4, 0, 0]} />
                        </>
                      ) : (
                        <Bar dataKey="total" name="Count" fill="#123B68" radius={[4, 4, 0, 0]} />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: 13 }}>
                    No categorical segment columns available.
                  </div>
                )}
              </div>
            </div>
          </div>

          {dynamicData.numerical_analyses?.length > 0 && currentNumObj && (
            <div className="card" style={{ marginBottom: 22 }}>
              <div className="card-header">
                <div>
                  <div className="card-title">Numerical Distribution: {currentNumObj.column}</div>
                  <div className="card-subtitle">Histogram across value intervals</div>
                </div>
                <select className="filter-select" value={selectedNumCol} onChange={(e) => setSelectedNumCol(e.target.value)}>
                  {dynamicData.numerical_analyses.map((n) => (
                    <option key={n.column} value={n.column}>{n.column}</option>
                  ))}
                </select>
              </div>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={currentNumObj.histogram}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                    <XAxis dataKey="range" stroke="#6B7280" fontSize={10.5} />
                    <YAxis stroke="#6B7280" fontSize={11} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    {kpis.has_churn_target ? (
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
            </div>
          )}

          {/* Dynamic Model Performance Section for THIS dataset */}
          <ModelPerformancePanel evaluation={dynamicData.model_evaluation} />
        </>
      )}
    </div>
  );
}
