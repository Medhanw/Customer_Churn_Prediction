import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Lightbulb, ShieldAlert, AlertTriangle, Info, CheckCircle2, Sparkles } from "lucide-react";
import { getRetentionInsights } from "../api/client";
import { useAuth } from "../context/AuthContext";
import NoDatasetState from "../components/NoDatasetState";

export default function Retention() {
  const { activeDatasetId } = useAuth();
  const [payload, setPayload] = useState({ dataset_name: "", insights: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeDatasetId) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await getRetentionInsights({ dataset_id: activeDatasetId });
        if (active) setPayload(res.data);
      } catch (err) {
        console.error("Failed loading retention insights:", err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeDatasetId]);

  if (!activeDatasetId) {
    return (
      <NoDatasetState
        title="No Dataset Selected for Retention Insights"
        message="Upload or select a customer dataset to generate data-driven segment findings and retention suggestions."
      />
    );
  }

  const getSeverityBadge = (sev) => {
    switch (sev) {
      case "Critical":
        return <span className="badge badge-high"><ShieldAlert size={12} /> Critical</span>;
      case "High":
        return <span className="badge badge-medium"><AlertTriangle size={12} /> High</span>;
      case "Medium":
        return <span className="badge badge-blue">Medium</span>;
      case "Low":
        return <span className="badge badge-low"><CheckCircle2 size={12} /> Protective</span>;
      default:
        return <span className="badge badge-navy">{sev}</span>;
    }
  };

  return (
    <div className="page-content">
      <div className="card" style={{ marginBottom: 20, background: "var(--bg-soft-blue)", borderColor: "#C8DEFF" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--navy)", display: "flex", alignItems: "center", gap: 8 }}>
              <Lightbulb size={19} color="var(--royal)" /> Retention Insights — {payload.dataset_name}
            </div>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4, maxWidth: 820 }}>
              Empirical segment findings calculated dynamically from the active dataset. Observed patterns indicate historical statistical associations, not guaranteed future outcomes.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="badge badge-gold" style={{ fontSize: 12.5 }}>
              {payload.insights?.length || 0} Findings
            </span>
            <Link to="/app/assistant" className="btn-primary" style={{ padding: "6px 12px", fontSize: 12 }}>
              <Sparkles size={13} /> Discuss in Retainly AI
            </Link>
          </div>
        </div>
      </div>

      <div className="alert alert-info" style={{ marginBottom: 20 }}>
        <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          <strong>Analytical Distinction:</strong> Historical churn rates below reflect observed attrition in the selected dataset; suggested actions are strategic recommendations rather than guaranteed outcomes.
        </span>
      </div>

      {loading ? (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
          Calculating empirical retention insights...
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: 18 }}>
          {(payload.insights || []).map((item) => (
            <div key={item.id} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 15.5, fontWeight: 700, color: "var(--navy)" }}>{item.title}</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--royal)", marginTop: 2 }}>
                      Segment: {item.segment}
                    </div>
                  </div>
                  {getSeverityBadge(item.severity)}
                </div>

                {item.churn_rate !== null && item.churn_rate !== undefined && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, background: "var(--bg-page)", padding: 12, borderRadius: 8, marginTop: 12, border: "1px solid var(--border-light)" }}>
                    <div>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>Observed Churn</div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: item.severity === "Low" ? "var(--success)" : "var(--danger)" }}>
                        {item.churn_rate}%
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>Affected</div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: "var(--navy)" }}>
                        {Number(item.affected_customers || 0).toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>Base Share</div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: "var(--navy)" }}>
                        {item.percentage_of_base != null ? `${item.percentage_of_base}%` : "—"}
                      </div>
                    </div>
                  </div>
                )}

                <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 12 }}>
                  <strong>Observed Pattern:</strong> {item.finding}
                </p>
                {item.interpretation && (
                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>
                    <strong>Note:</strong> {item.interpretation}
                  </p>
                )}
              </div>

              <div style={{ background: "var(--bg-soft-blue)", border: "1px solid #C8DEFF", borderRadius: 8, padding: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--navy)", textTransform: "uppercase", marginBottom: 4 }}>
                  Suggested Business Action
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-primary)" }}>{item.action}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
