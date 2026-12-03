import { Link } from "react-router-dom";
import { Database, UploadCloud, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function NoDatasetState({ title, message, ctaLabel = "Upload Dataset" }) {
  const { datasets, selectActiveDataset } = useAuth();

  return (
    <div className="page-content">
      <div className="card" style={{ maxWidth: 680, margin: "28px auto", textAlign: "center", padding: "42px 28px" }}>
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
          <Database size={28} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: "var(--navy)", marginBottom: 8 }}>
          {title}
        </h2>
        <p style={{ fontSize: 14, color: "var(--text-secondary)", maxWidth: 480, margin: "0 auto 24px" }}>
          {message}
        </p>

        <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
          <Link to="/app/dataset-studio" className="btn-primary">
            <UploadCloud size={16} /> {ctaLabel}
          </Link>
        </div>

        {datasets.length > 0 && (
          <div style={{ marginTop: 28, paddingTop: 20, borderTop: "1px solid var(--border-light)", textAlign: "left" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 10 }}>
              Or select one of your uploaded datasets:
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {datasets.slice(0, 5).map((ds) => (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => selectActiveDataset(ds.id)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 14px",
                    background: "var(--bg-page)",
                    border: "1px solid var(--border-light)",
                    borderRadius: 8,
                    width: "100%",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--navy)" }}>{ds.name}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {ds.row_count.toLocaleString()} rows &bull; {ds.column_count} cols
                    </div>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--royal)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                    Open <ArrowRight size={13} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
