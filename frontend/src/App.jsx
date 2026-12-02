import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import Overview from "./pages/Overview";
import Analytics from "./pages/Analytics";
import Directory from "./pages/Directory";
import Predict from "./pages/Predict";
import Retention from "./pages/Retention";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import { checkHealth } from "./api/client";
import "./App.css";

export default function App() {
  const [activePage, setActivePage] = useState("overview");
  const [apiStatus, setApiStatus] = useState("Checking...");
  const [totalRecords, setTotalRecords] = useState(7043);

  const verifyHealth = async () => {
    try {
      const res = await checkHealth();
      setApiStatus(res.data.status || "Healthy");
      if (res.data.total_records) {
        setTotalRecords(res.data.total_records);
      }
    } catch (err) {
      setApiStatus("Offline");
    }
  };

  useEffect(() => {
    verifyHealth();

    // Recheck health periodically
    const interval = setInterval(verifyHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  const renderActivePage = () => {
    switch (activePage) {
      case "overview":
        return <Overview apiStatus={apiStatus} onRetryConnection={verifyHealth} />;
      case "analytics":
        return <Analytics />;
      case "directory":
        return <Directory />;
      case "predict":
        return <Predict />;
      case "retention":
        return <Retention />;
      case "reports":
        return <Reports />;
      case "settings":
        return <Settings />;
      default:
        return <Overview apiStatus={apiStatus} onRetryConnection={verifyHealth} />;
    }
  };

  return (
    <div className="app-container">
      {/* Persistent Left Sidebar */}
      <Sidebar activePage={activePage} setActivePage={setActivePage} />

      {/* Main Content Layout */}
      <div className="main-wrapper">
        <Topbar
          activePage={activePage}
          apiStatus={apiStatus}
          totalRecords={totalRecords}
          onRetryConnection={verifyHealth}
        />

        <main>{renderActivePage()}</main>

        <footer
          style={{
            borderTop: "1px solid var(--border-subtle)",
            padding: "20px 32px",
            fontSize: 12,
            color: "var(--text-muted)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <strong>ChurnIQ Platform v2.1</strong> &bull; Intelligent Customer Churn Prediction & Retention Analytics
          </div>
          <div>
            Engineered with Gradient Boosting (scikit-learn 1.6.1), FastAPI & React
          </div>
        </footer>
      </div>
    </div>
  );
}
