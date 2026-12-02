import React, { useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Download,
  CheckCircle,
  Database,
  BarChart3,
  Calendar,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import {
  getDownloadCustomersUrl,
  getDownloadAnalyticsUrl,
  getDownloadPdfUrl,
} from "../api/client";

export default function Reports() {
  const [selectedContract, setSelectedContract] = useState("All");
  const [pdfGenerating, setPdfGenerating] = useState(false);

  const handleDownloadPdf = () => {
    setPdfGenerating(true);
    const link = document.createElement("a");
    link.href = getDownloadPdfUrl();
    link.download = "churniq_executive_retention_report.pdf";
    link.click();
    setTimeout(() => setPdfGenerating(false), 2000);
  };

  return (
    <div className="page-content">
      {/* Header Info */}
      <div className="card" style={{ marginBottom: 24, background: "linear-gradient(135deg, #131620, #191E2C)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>
              Data Export & Executive Reporting Center
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6, maxWidth: 750 }}>
              Export sanitized dataset extracts, batch model outputs, and generate publication-ready executive PDF retention audits for stakeholders and leadership reviews.
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--gold-primary)", fontSize: 12, fontWeight: 600 }}>
            <Calendar size={15} /> Real-Time Sync
          </div>
        </div>
      </div>

      {/* Grid of Report Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 20, marginBottom: 30 }}>
        {/* 1. Executive PDF Report */}
        <div className="card" style={{ border: "1px solid var(--gold-primary)", background: "linear-gradient(145deg, var(--bg-card), #181C26)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: "var(--gold-subtle)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--gold-primary)" }}>
              <FileText size={22} />
            </div>
            <span className="badge badge-medium">PDF Audit</span>
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>
            Executive Retention Audit (PDF)
          </div>
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 20 }}>
            Formal enterprise document compiled dynamically via ReportLab. Includes ChurnIQ branding, executive summary, KPI tables, model evaluation performance, and prioritized retention playbooks.
          </p>
          <button
            className="btn-primary"
            onClick={handleDownloadPdf}
            disabled={pdfGenerating}
            style={{ width: "100%", justifyContent: "center" }}
          >
            <Download size={16} />
            {pdfGenerating ? "Generating Executive PDF..." : "Generate & Download PDF Audit"}
          </button>
        </div>

        {/* 2. Customer Database CSV */}
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "center", color: "#38BDF8" }}>
              <Database size={22} />
            </div>
            <span className="badge badge-retained">7,043 Records</span>
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>
            Customer Intelligence Extract (CSV)
          </div>
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 14 }}>
            Full dataset export featuring all raw features, model-predicted churn probabilities, calibrated risk segments, and tailored retention suggestions.
          </p>

          <div style={{ marginBottom: 16 }}>
            <label className="filter-label" style={{ display: "block", marginBottom: 6 }}>Filter by Contract:</label>
            <select
              className="filter-select"
              value={selectedContract}
              onChange={(e) => setSelectedContract(e.target.value)}
              style={{ width: "100%" }}
            >
              <option value="All">All Customer Accounts (7,043)</option>
              <option value="Month-to-month">Month-to-month (3,875)</option>
              <option value="One year">One year (1,473)</option>
              <option value="Two year">Two year (1,695)</option>
            </select>
          </div>

          <a
            href={getDownloadCustomersUrl(selectedContract !== "All" ? { contract: selectedContract } : {})}
            className="btn-secondary"
            style={{ width: "100%", justifyContent: "center", textDecoration: "none" }}
            download
          >
            <Download size={15} /> Download Customer Data (CSV)
          </a>
        </div>

        {/* 3. Analytics Summary CSV */}
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--risk-low)" }}>
              <BarChart3 size={22} />
            </div>
            <span className="badge badge-low">BI Summary</span>
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>
            Analytics & Cohort Summary (CSV)
          </div>
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 20 }}>
            Structured summary data table ready for Microsoft Excel, Tableau, or Power BI. Includes high-level KPIs, contract churn crosstabs, and risk distribution metrics.
          </p>
          <a
            href={getDownloadAnalyticsUrl()}
            className="btn-secondary"
            style={{ width: "100%", justifyContent: "center", textDecoration: "none", marginTop: "auto" }}
            download
          >
            <Download size={15} /> Download Analytics Summary (CSV)
          </a>
        </div>
      </div>

      {/* Report Features Overview */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 14 }}>
          Executive Report Data Dictionary & Governance
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            <strong style={{ color: "var(--text-primary)" }}>Privacy & PII Protection:</strong> The platform replaces individual customer names and addresses with unique anonymous IDs (e.g., 7590-VHVEG), preserving GDPR and enterprise privacy requirements.
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            <strong style={{ color: "var(--text-primary)" }}>Reproducibility:</strong> All metrics, percentages, and risk scores are derived strictly from the verified dataset and model pipeline—no synthetic or randomized numbers.
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            <strong style={{ color: "var(--text-primary)" }}>Model Alignment:</strong> The PDF audit documents the exact Gradient Boosting hyperparameter configuration, training metadata, and verified test ROC-AUC score (0.8454).
          </div>
        </div>
      </div>
    </div>
  );
}
