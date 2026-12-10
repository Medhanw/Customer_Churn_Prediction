import { useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import Overview from "./pages/Overview";
import Analytics from "./pages/Analytics";
import Directory from "./pages/Directory";
import Predict from "./pages/Predict";
import DatasetStudio from "./pages/DatasetStudio";
import AiAssistant from "./pages/AiAssistant";
import Retention from "./pages/Retention";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";

import "./App.css";

function ProtectedRoute({ children }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-page)", color: "var(--navy)", fontWeight: 600 }}>
        Loading Retainly workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

function WorkspaceLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isAssistantPage = location.pathname === "/app/assistant";

  return (
    <div className="workspace-shell">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="main-area">
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main style={{ flex: 1 }}>
          <Routes>
            <Route path="overview" element={<Overview />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="directory" element={<Directory />} />
            <Route path="predict" element={<Predict />} />
            <Route path="dataset-studio" element={<DatasetStudio />} />
            <Route path="assistant" element={<AiAssistant />} />
            <Route path="retention" element={<Retention />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="overview" replace />} />
          </Routes>
        </main>
        {!isAssistantPage && (
          <Link to="/app/assistant" className="ai-floating-cta" title="Ask Retainly AI about your dataset">
            <Sparkles size={16} />
            <span>Ask Retainly AI</span>
          </Link>
        )}
        <footer style={{ borderTop: "1px solid var(--border-light)", background: "var(--bg-surface)", padding: "14px 28px", fontSize: 12, color: "var(--text-muted)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <span><strong>Retainly</strong> — Customer Data Intelligence Platform</span>
          <span>Turn Customer Data Into Intelligence.</span>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route
            path="/app/*"
            element={
              <ProtectedRoute>
                <WorkspaceLayout />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
