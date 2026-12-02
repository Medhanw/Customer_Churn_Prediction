import React from "react";
import { Database, Cpu, RefreshCw } from "lucide-react";

const pageTitles = {
  overview: {
    title: "Executive Overview",
    desc: "Key performance metrics and overall churn health across 7,043 accounts",
  },
  analytics: {
    title: "Customer Analytics & Segmentation",
    desc: "Behavioral cohorts, tenure distributions, and service adoption factors",
  },
  directory: {
    title: "Customer Directory & Risk Records",
    desc: "Filter, search, and inspect individual customer accounts and risk scores",
  },
  predict: {
    title: "Predict Churn & Batch Scoring",
    desc: "Real-time single customer inference and batch CSV machine learning scoring",
  },
  retention: {
    title: "Retention Insights & Playbooks",
    desc: "Actionable strategic interventions backed by verified empirical dataset findings",
  },
  reports: {
    title: "Reports & Executive PDF Export",
    desc: "Generate professional audit reports and download formatted dataset extracts",
  },
  settings: {
    title: "System Settings & Model Architecture",
    desc: "Gradient Boosting classifier specifications, hyperparams, and risk calibration",
  },
};

export default function Topbar({
  activePage,
  apiStatus,
  totalRecords = 7043,
  onRetryConnection,
}) {
  const current = pageTitles[activePage] || {
    title: "Dashboard",
    desc: "ChurnIQ Analytics Platform",
  };

  const isOnline = apiStatus === "Healthy" || apiStatus === "Running";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <h1 className="topbar-title">{current.title}</h1>
        <div className="topbar-breadcrumbs">
          <span>ChurnIQ</span>
          <span>/</span>
          <span className="active">{current.title}</span>
        </div>
      </div>

      <div className="topbar-right">
        {/* Dataset Record Badge */}
        <div className="topbar-badge gold">
          <Database size={13} />
          <span>{totalRecords.toLocaleString()} Verified Records</span>
        </div>

        {/* Model Architecture Badge */}
        <div className="topbar-badge">
          <Cpu size={13} />
          <span>Gradient Boosting (v1.6.1)</span>
        </div>

        {/* Live API Health Status */}
        <div className="topbar-badge">
          <span className={`pulse-dot ${isOnline ? "online" : "offline"}`} />
          <span>API: {isOnline ? "Online" : "Offline"}</span>
          {!isOnline && onRetryConnection && (
            <button
              type="button"
              className="btn-retry"
              onClick={onRetryConnection}
              title="Retry connection to backend at http://127.0.0.1:8000"
            >
              <RefreshCw size={10} /> Retry
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
