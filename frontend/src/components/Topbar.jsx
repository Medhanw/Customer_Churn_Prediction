import { useLocation, Link } from "react-router-dom";
import { Menu, Database, RefreshCw, ChevronRight, Settings } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const routeMeta = {
  "/app/overview": { title: "Overview", crumb: "Overview" },
  "/app/analytics": { title: "Customer Analytics", crumb: "Customer Analytics" },
  "/app/directory": { title: "Customer Directory", crumb: "Customer Directory" },
  "/app/predict": { title: "Predict Churn", crumb: "Predict Churn" },
  "/app/dataset-studio": { title: "Dataset Studio", crumb: "Dataset Studio" },
  "/app/assistant": { title: "Retainly AI Assistant", crumb: "Retainly AI" },
  "/app/retention": { title: "Retention Insights", crumb: "Retention Insights" },
  "/app/reports": { title: "Reports", crumb: "Reports" },
  "/app/settings": { title: "Settings", crumb: "Settings" },
};

export default function Topbar({ onOpenMobile }) {
  const location = useLocation();
  const { apiStatus, verifyApiHealth, datasets, activeDatasetId, activeDataset, selectActiveDataset } = useAuth();

  const meta = routeMeta[location.pathname] || {
    title: "Retainly Workspace",
    crumb: "Workspace",
  };
  const isOnline = apiStatus === "Online";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
        >
          <Menu size={19} />
        </button>

        <div>
          <h1 className="topbar-title">{meta.title}</h1>
          <div className="topbar-breadcrumb">
            <span>Retainly</span>
            <ChevronRight size={12} />
            <span style={{ color: "var(--royal)", fontWeight: 600 }}>{meta.crumb}</span>
          </div>
        </div>
      </div>

      <div className="topbar-right">
        <div className="dataset-switcher" title="Select active workspace dataset">
          <Database size={13} color="var(--royal)" />
          <select
            aria-label="Active dataset"
            value={activeDatasetId ?? ""}
            onChange={(e) => selectActiveDataset(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">No dataset selected (Home)</option>
            {datasets.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.name} ({ds.row_count.toLocaleString()} rows)
              </option>
            ))}
          </select>
        </div>

        <span className="badge badge-navy">
          {activeDataset ? `${activeDataset.row_count.toLocaleString()} Records` : "No Dataset Active"}
        </span>

        <div
          className={`badge ${isOnline ? "badge-low" : "badge-high"}`}
          style={{ gap: 6 }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: isOnline ? "var(--success)" : "var(--danger)",
              display: "inline-block",
            }}
          />
          <span>API: {apiStatus}</span>
          {!isOnline && (
            <button
              type="button"
              onClick={verifyApiHealth}
              title="Retry API connection"
              style={{ display: "inline-flex", alignItems: "center", color: "inherit" }}
            >
              <RefreshCw size={11} />
            </button>
          )}
        </div>

        <Link
          to="/app/settings"
          className="btn-secondary"
          style={{ padding: "6px 10px" }}
          title="Account & Settings"
        >
          <Settings size={14} />
        </Link>
      </div>
    </header>
  );
}
