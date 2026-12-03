import { Link } from "react-router-dom";
import {
  Sparkles,
  ArrowRight,
  BrainCircuit,
  PieChart,
  Database,
  Users,
  Lightbulb,
  FileText,
  UploadCloud,
  ShieldCheck,
  CheckCircle2,
  BarChart3,
  Layers,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import RetainlyLogo from "../components/RetainlyLogo";

const features = [
  {
    icon: BrainCircuit,
    title: "AI-Powered Churn Prediction",
    desc: "Score customer churn risk using a calibrated Gradient Boosting pipeline and dynamically evaluate accuracy, precision, recall, F1, and ROC-AUC on compatible labeled datasets.",
  },
  {
    icon: PieChart,
    title: "Interactive Customer Analytics",
    desc: "Explore demographic, tenure, contract, and billing drivers with responsive Recharts visualizations and dimension selectors.",
  },
  {
    icon: Database,
    title: "Dynamic Dataset Studio",
    desc: "Upload any CSV or Excel dataset, inspect automated profiling and data quality diagnostics, map churn columns, and generate instant analytics.",
  },
  {
    icon: Users,
    title: "Customer Directory",
    desc: "Search, sort, filter, and inspect customer records belonging exclusively to your active dataset with clear historical vs. predicted distinctions.",
  },
  {
    icon: Lightbulb,
    title: "Data-Driven Business Insights",
    desc: "Surface empirical attrition patterns and retention opportunities grounded directly in observed dataset metrics.",
  },
  {
    icon: FileText,
    title: "Automated PDF & CSV Reports",
    desc: "Generate downloadable PDF executive audits and CSV exports strictly scoped to your selected dataset and user account.",
  },
];

const workflowSteps = [
  { step: "1", title: "Upload Customer Data", desc: "Import CSV or Excel datasets securely into your isolated workspace." },
  { step: "2", title: "Profile & Map Columns", desc: "Review data quality, missingness, and confirm your churn target column." },
  { step: "3", title: "Analyse Behaviour", desc: "Explore segment churn rates and numerical feature distributions." },
  { step: "4", title: "Evaluate ML Model", desc: "Inspect dynamic evaluation metrics and confusion matrices where supported." },
  { step: "5", title: "Generate Reports", desc: "Export PDF executive summaries and actionable retention insights." },
];

const technologies = [
  "Python 3.11",
  "Pandas",
  "NumPy",
  "Scikit-learn 1.6.1",
  "FastAPI",
  "React 19",
  "Recharts",
  "PostgreSQL",
  "Docker & Compose",
  "GitHub Actions",
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/">
            <RetainlyLogo size={34} />
          </Link>

          <nav className="landing-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#capabilities">Capabilities</a>
            <a href="#technology">Tech Stack</a>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {user ? (
              <Link to="/app/overview" className="btn-primary">
                Open Workspace <ArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Get Started <ArrowRight size={15} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="landing-hero">
        <div className="landing-container hero-grid">
          <div>
            <span className="badge badge-gold">
              <Sparkles size={12} /> Retainly • Customer Data Intelligence Platform
            </span>
            <h1 className="hero-title">
              Understand Customer Churn. <span>Predict Risk.</span> Improve Retention.
            </h1>
            <p className="hero-subtitle">
              Turn Customer Data Into Intelligence. Upload your customer datasets, inspect data quality, evaluate churn risk dynamically, and generate executive retention reports inside an isolated multi-user SaaS workspace.
            </p>

            <div className="hero-actions">
              <Link to={user ? "/app/overview" : "/register"} className="btn-primary" style={{ padding: "12px 24px", fontSize: 15 }}>
                {user ? "Launch Dashboard" : "Get Started Free"} <ArrowRight size={17} />
              </Link>
              <a href="#features" className="btn-secondary" style={{ padding: "12px 22px", fontSize: 15 }}>
                Explore Features
              </a>
            </div>

            <div className="hero-metrics-strip">
              <div className="hero-metric-item">
                <strong>CSV &amp; Excel</strong>
                <span>Dynamic Dataset Studio</span>
              </div>
              <div className="hero-metric-item">
                <strong>Dynamic Eval</strong>
                <span>Dataset-Specific ML Metrics</span>
              </div>
              <div className="hero-metric-item">
                <strong>Multi-User</strong>
                <span>Isolated Data &amp; Reports</span>
              </div>
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #D6E4FA",
              borderRadius: 18,
              padding: 24,
              boxShadow: "0 20px 50px rgba(18, 59, 104, 0.12)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, paddingBottom: 12, borderBottom: "1px solid var(--border-light)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#EF4444" }} />
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#FFC928" }} />
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#10B981" }} />
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--navy)", marginLeft: 8 }}>
                  Retainly Intelligence Preview
                </span>
              </div>
              <span className="badge badge-blue">Illustrative UI</span>
            </div>

            <svg viewBox="0 0 460 285" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="Retainly Analytics Preview Illustration">
              <rect x="6" y="6" width="140" height="68" rx="10" fill="#F5F7FA" stroke="#E5EAF2" />
              <text x="20" y="28" fill="#6B7280" fontSize="10" fontWeight="600">DATA PROFILING</text>
              <text x="20" y="54" fill="#123B68" fontSize="17" fontWeight="800">Auto Schema</text>

              <rect x="160" y="6" width="140" height="68" rx="10" fill="#EAF3FF" stroke="#C5DCFE" />
              <text x="174" y="28" fill="#123B68" fontSize="10" fontWeight="600">ML EVALUATION</text>
              <text x="174" y="54" fill="#3478F6" fontSize="17" fontWeight="800">Per Dataset</text>

              <rect x="314" y="6" width="140" height="68" rx="10" fill="#FFF7DB" stroke="#F5D776" />
              <text x="328" y="28" fill="#8F6800" fontSize="10" fontWeight="600">EXPORT ENGINE</text>
              <text x="328" y="54" fill="#123B68" fontSize="17" fontWeight="800">PDF &amp; CSV</text>

              <rect x="6" y="88" width="276" height="186" rx="12" fill="#FFFFFF" stroke="#E5EAF2" />
              <text x="22" y="112" fill="#123B68" fontSize="12" fontWeight="700">Segment Churn Comparison</text>
              <line x1="22" y1="242" x2="262" y2="242" stroke="#E5EAF2" />
              <rect x="42" y="136" width="40" height="106" rx="5" fill="#3478F6" />
              <text x="40" y="258" fill="#6B7280" fontSize="9.5">Seg A</text>
              <rect x="122" y="180" width="40" height="62" rx="5" fill="#7FB0FA" />
              <text x="120" y="258" fill="#6B7280" fontSize="9.5">Seg B</text>
              <rect x="202" y="212" width="40" height="30" rx="4" fill="#FFC928" />
              <text x="200" y="258" fill="#6B7280" fontSize="9.5">Seg C</text>

              <rect x="296" y="88" width="158" height="186" rx="12" fill="#123B68" />
              <text x="312" y="112" fill="#FFFFFF" fontSize="11.5" fontWeight="700">Risk &amp; Matrix</text>
              <rect x="316" y="130" width="56" height="44" rx="6" fill="#1E4E86" />
              <text x="344" y="156" textAnchor="middle" fill="#10B981" fontSize="12" fontWeight="800">TN</text>
              <rect x="378" y="130" width="56" height="44" rx="6" fill="#1E4E86" />
              <text x="406" y="156" textAnchor="middle" fill="#FFC928" fontSize="12" fontWeight="800">FP</text>
              <rect x="316" y="180" width="56" height="44" rx="6" fill="#1E4E86" />
              <text x="344" y="206" textAnchor="middle" fill="#EF4444" fontSize="12" fontWeight="800">FN</text>
              <rect x="378" y="180" width="56" height="44" rx="6" fill="#1E4E86" />
              <text x="406" y="206" textAnchor="middle" fill="#60A5FA" fontSize="12" fontWeight="800">TP</text>
              <rect x="316" y="236" width="118" height="22" rx="6" fill="#3478F6" />
              <text x="375" y="251" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="600">Validated Metrics</text>
            </svg>
          </div>
        </div>
      </section>

      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="section-header">
            <span className="badge badge-blue">Platform Capabilities</span>
            <h2>Turn Customer Data Into Intelligence</h2>
            <p>
              Built for analytical accuracy—combining dynamic dataset profiling, supervised ML evaluation, and executive reporting.
            </p>
          </div>

          <div className="features-grid-3">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="feature-card">
                  <div className="feature-icon-box">
                    <Icon size={22} />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="landing-section soft">
        <div className="landing-container">
          <div className="section-header">
            <span className="badge badge-gold">Workflow</span>
            <h2>How Retainly Works</h2>
            <p>From uploaded spreadsheets to validated insights and downloadable reports in five steps.</p>
          </div>

          <div className="workflow-grid">
            {workflowSteps.map((s) => (
              <div key={s.step} className="workflow-step">
                <div className="workflow-num">{s.step}</div>
                <h4 style={{ fontSize: 15, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
                  {s.title}
                </h4>
                <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="capabilities" className="landing-section">
        <div className="landing-container" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 32, alignItems: "center" }}>
          <div style={{ background: "var(--bg-soft-blue)", borderRadius: 16, padding: 28, border: "1px solid #C8DEFF" }}>
            <span className="badge badge-navy" style={{ marginBottom: 12 }}>Dataset Studio</span>
            <h3 style={{ fontSize: 24, fontWeight: 800, color: "var(--navy)", marginBottom: 12 }}>
              Built for Your Real Customer Data
            </h3>
            <p style={{ fontSize: 14.5, color: "var(--text-secondary)", marginBottom: 18 }}>
              Every authenticated user gets a private workspace. Upload CSV or Excel files, verify missing values and duplicates, map churn targets, evaluate model performance when compatible, and generate reports scoped strictly to that dataset.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                "Dataset-specific model evaluation with confusion matrix & F1",
                "Strict user-level dataset and report isolation in PostgreSQL",
                "Honest handling of unlabeled or incompatible schemas",
              ].map((pt) => (
                <div key={pt} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, fontWeight: 600, color: "var(--navy)" }}>
                  <CheckCircle2 size={17} color="var(--success)" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div className="card">
              <UploadCloud size={22} color="var(--royal)" style={{ marginBottom: 10 }} />
              <h4 style={{ fontSize: 15, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>CSV &amp; Excel Support</h4>
              <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Validated .csv, .xlsx, and .xls ingestion with size limits and schema profiling.</p>
            </div>
            <div className="card">
              <ShieldCheck size={22} color="var(--success)" style={{ marginBottom: 10 }} />
              <h4 style={{ fontSize: 15, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>Argon2 + JWT Auth</h4>
              <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Protected routes, HttpOnly cookies, and backend ownership verification.</p>
            </div>
            <div className="card">
              <BarChart3 size={22} color="var(--royal)" style={{ marginBottom: 10 }} />
              <h4 style={{ fontSize: 15, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>No Fake Metrics</h4>
              <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Every KPI, confusion matrix, and insight is computed strictly from your selected dataset.</p>
            </div>
            <div className="card">
              <Layers size={22} color="#B88600" style={{ marginBottom: 10 }} />
              <h4 style={{ fontSize: 15, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>Containerized Stack</h4>
              <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Dockerfiles, Compose with PostgreSQL volumes, and GitHub Actions CI.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="technology" className="landing-section soft">
        <div className="landing-container">
          <div className="section-header" style={{ marginBottom: 30 }}>
            <span className="badge badge-blue">Production Architecture</span>
            <h2>Powered by Modern Data &amp; Web Engineering</h2>
          </div>
          <div className="tech-pill-grid">
            {technologies.map((tech) => (
              <span key={tech} className="tech-pill">{tech}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section navy" style={{ textAlign: "center", padding: "64px 24px" }}>
        <div className="landing-container" style={{ maxWidth: 680 }}>
          <h2 style={{ fontSize: 32, fontWeight: 800, marginBottom: 12 }}>
            Turn Customer Data Into Intelligence
          </h2>
          <p style={{ color: "#CBD5E1", fontSize: 15.5, marginBottom: 26 }}>
            Sign up to upload your first dataset, explore segment drivers, evaluate ML performance, and generate downloadable PDF reports.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap" }}>
            <Link to={user ? "/app/overview" : "/register"} className="btn-gold" style={{ padding: "12px 26px", fontSize: 15 }}>
              {user ? "Go to Workspace" : "Create Free Account"} <ArrowRight size={16} />
            </Link>
            {!user && (
              <Link to="/login" className="btn-secondary" style={{ padding: "12px 24px", fontSize: 15 }}>
                Sign In
              </Link>
            )}
          </div>
        </div>
      </section>

      <footer style={{ background: "#0D2B4D", color: "#94A3B8", padding: "26px 24px", fontSize: 13 }}>
        <div className="landing-container" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div style={{ color: "#FFFFFF", fontWeight: 700 }}>
            Retainly — Customer Data Intelligence Platform
          </div>
          <div>
            Turn Customer Data Into Intelligence.
          </div>
        </div>
      </footer>
    </div>
  );
}
