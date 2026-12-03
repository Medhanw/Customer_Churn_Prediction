import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileText,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import {
  listReportHistory,
  generateAndSaveReport,
  downloadReportBlob,
} from "../api/client";
import { useAuth } from "../context/AuthContext";

function saveBlob(blobData, filename) {
  const url = URL.createObjectURL(new Blob([blobData]));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const { activeDataset, activeDatasetId } = useAuth();
  const [reportType, setReportType] = useState("pdf_analytics");
  const [customTitle, setCustomTitle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fetchHistory = useCallback(async (dsId) => {
    if (!dsId) {
      setHistory([]);
      return;
    }
    setLoadingHistory(true);
    try {
      const res = await listReportHistory({ dataset_id: dsId });
      setHistory(res.data || []);
    } catch (err) {
      console.error("Failed loading report history:", err);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) {
        setMessage("");
        setError("");
        await fetchHistory(activeDatasetId);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeDatasetId, fetchHistory]);

  // CHANGE 4: Reports must ONLY be available after a dataset is uploaded & processed
  if (!activeDataset || (activeDataset.processing_status && activeDataset.processing_status !== "processed")) {
    return (
      <div className="page-content">
        <div className="card" style={{ maxWidth: 660, margin: "32px auto", textAlign: "center", padding: "44px 28px" }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 14,
              background: "var(--bg-soft-blue)",
              color: "var(--royal)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <FileText size={28} />
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: "var(--navy)", marginBottom: 8 }}>
            Reports Locked Until Dataset Analysis
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", maxWidth: 460, margin: "0 auto 24px" }}>
            Your reports will appear here once you upload and analyse a dataset.
          </p>
          <Link to="/app/dataset-studio" className="btn-primary">
            <UploadCloud size={16} /> Upload Dataset
          </Link>
        </div>
      </div>
    );
  }

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        dataset_id: activeDataset.id,
        report_type: reportType,
        title: customTitle.trim() || undefined,
      };
      const res = await generateAndSaveReport(payload);
      const record = res.data;
      setMessage(`Generated '${record.title}' for ${activeDataset.name}. Downloading file...`);
      setCustomTitle("");
      await fetchHistory(activeDataset.id);

      const blobRes = await downloadReportBlob(record.id);
      const ext = record.report_type.startsWith("pdf") ? "pdf" : "csv";
      saveBlob(blobRes.data, `retainly_report_${record.id}.${ext}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to generate report.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadExisting = async (record) => {
    try {
      const blobRes = await downloadReportBlob(record.id);
      const ext = record.report_type.startsWith("pdf") ? "pdf" : "csv";
      saveBlob(blobRes.data, `retainly_report_${record.id}.${ext}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to download saved report.");
    }
  };

  const evalAvailable = Boolean(activeDataset.evaluation?.available);

  return (
    <div className="page-content">
      <div className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <div>
            <div className="card-title">
              <Sparkles size={18} color="var(--royal)" /> Generate Report — {activeDataset.name}
            </div>
            <div className="card-subtitle">
              Reports reflect only <strong>{activeDataset.name}</strong> ({activeDataset.row_count.toLocaleString()} records).{" "}
              {evalAvailable
                ? "Valid ML model evaluation metrics will be included in the PDF."
                : "Model evaluation section is omitted because model evaluation is unavailable for this dataset."}
            </div>
          </div>
          <span className={`badge ${evalAvailable ? "badge-low" : "badge-blue"}`}>
            {evalAvailable ? "Includes ML Evaluation" : "Analytics & Insights Only"}
          </span>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={16} /> <span>{error}</span>
          </div>
        )}
        {message && (
          <div className="alert alert-success">
            <CheckCircle2 size={16} /> <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleGenerate} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, alignItems: "end" }}>
          <div>
            <label className="form-label">Active Dataset</label>
            <input type="text" className="form-input" value={activeDataset.name} disabled style={{ background: "var(--bg-page)", fontWeight: 600 }} />
          </div>

          <div>
            <label className="form-label">Report Format</label>
            <select
              className="form-select"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="pdf_analytics">PDF Executive Intelligence Report</option>
              <option value="csv_summary">CSV Analytics &amp; KPI Summary</option>
              <option value="csv_segments">CSV Segment Breakdown</option>
              <option value="csv_churn">CSV Full Dataset Export</option>
            </select>
          </div>

          <div>
            <label className="form-label">Report Title (Optional)</label>
            <input
              type="text"
              className="form-input"
              placeholder={`e.g., ${activeDataset.name} Executive Audit`}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
          </div>

          <div>
            <button type="submit" className="btn-primary" disabled={generating} style={{ width: "100%" }}>
              <FileText size={16} />
              {generating ? "Generating..." : "Generate & Download"}
            </button>
          </div>
        </form>
      </div>

      {/* Report History Scoped Strictly to Selected Dataset */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              <Clock size={17} color="var(--royal)" /> Report History for {activeDataset.name} ({history.length})
            </div>
            <div className="card-subtitle">
              Reports are isolated per dataset and authenticated user
            </div>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Dataset</th>
                <th>Type</th>
                <th>Generated At</th>
                <th style={{ textAlign: "right" }}>Download</th>
              </tr>
            </thead>
            <tbody>
              {loadingHistory ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 30, color: "var(--text-muted)" }}>
                    Loading report history...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 30, color: "var(--text-muted)" }}>
                    No reports generated for this dataset yet. Click &quot;Generate &amp; Download&quot; above.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id}>
                    <td style={{ fontWeight: 700, color: "var(--navy)" }}>{rec.title}</td>
                    <td>{rec.dataset_name}</td>
                    <td>
                      <span className={`badge ${rec.report_type.startsWith("pdf") ? "badge-gold" : "badge-blue"}`}>
                        {rec.report_type.startsWith("pdf") ? <FileText size={11} /> : <FileSpreadsheet size={11} />}
                        {rec.report_type.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ color: "var(--text-secondary)" }}>
                      {new Date(rec.created_at).toLocaleString()}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: "5px 11px", fontSize: 12 }}
                        onClick={() => handleDownloadExisting(rec)}
                      >
                        <Download size={13} /> Download
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
