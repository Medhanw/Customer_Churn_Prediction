import React from "react";
import {
  LayoutDashboard,
  PieChart,
  Users,
  BrainCircuit,
  Lightbulb,
  FileSpreadsheet,
  Settings,
  Sparkles,
} from "lucide-react";

const navigationItems = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "analytics", label: "Customer Analytics", icon: PieChart },
  { id: "directory", label: "Customer Directory", icon: Users },
  { id: "predict", label: "Predict Churn", icon: BrainCircuit },
  { id: "retention", label: "Retention Insights", icon: Lightbulb },
  { id: "reports", label: "Reports", icon: FileSpreadsheet },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="brand-section">
        <div className="brand-logo">
          <div className="brand-icon">
            <Sparkles size={18} />
          </div>
          <div className="brand-title">
            Churn<span>IQ</span>
          </div>
        </div>
        <span className="brand-tag">v2.1</span>
      </div>

      {/* Navigation Group */}
      <div className="nav-group-label">Intelligence Platform</div>
      <nav className="nav-menu">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? "active" : ""}`}
              onClick={() => setActivePage(item.id)}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer Profile Snippet */}
      <div className="sidebar-footer">
        <div className="user-snippet">
          <div className="user-avatar">MW</div>
          <div className="user-info">
            <span className="user-name">Medha Wadekar</span>
            <span className="user-role">ML / Retention Analytics</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
