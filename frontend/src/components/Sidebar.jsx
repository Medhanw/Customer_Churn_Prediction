import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  PieChart,
  Users,
  BrainCircuit,
  Database,
  Lightbulb,
  FileSpreadsheet,
  Settings,
  Sparkles,
  LogOut,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import RetainlyLogo from "./RetainlyLogo";

const navigationItems = [
  { to: "/app/overview", label: "Overview", icon: LayoutDashboard },
  { to: "/app/analytics", label: "Customer Analytics", icon: PieChart },
  { to: "/app/directory", label: "Customer Directory", icon: Users },
  { to: "/app/predict", label: "Predict Churn", icon: BrainCircuit },
  { to: "/app/dataset-studio", label: "Dataset Studio", icon: Database },
  { to: "/app/assistant", label: "Retainly AI", icon: Sparkles },
  { to: "/app/retention", label: "Retention Insights", icon: Lightbulb },
  { to: "/app/reports", label: "Reports", icon: FileSpreadsheet },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { user, logout } = useAuth();

  const initials = (user?.full_name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  return (
    <>
      {mobileOpen && <div className="sidebar-backdrop" onClick={onCloseMobile} />}

      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <NavLink to="/" onClick={onCloseMobile}>
            <RetainlyLogo size={32} />
          </NavLink>
          <span className="badge badge-gold" style={{ fontSize: 10 }}>Platform</span>
          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              style={{ color: "var(--text-muted)", marginLeft: 6 }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="sidebar-section-label">Intelligence Workspace</div>
        <nav className="sidebar-nav">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <div className="avatar-circle">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "var(--navy)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {user?.full_name || "Authenticated User"}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {user?.email || ""}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="sidebar-link"
            style={{ color: "var(--danger)", justifyContent: "flex-start" }}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
