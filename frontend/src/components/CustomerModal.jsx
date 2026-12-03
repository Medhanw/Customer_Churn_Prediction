import { X, CheckCircle2, AlertTriangle, ShieldAlert, Award, CreditCard, Clock } from "lucide-react";

export default function CustomerModal({ customer, onClose }) {
  if (!customer) return null;

  const isChurn = customer.actual_churn === "Yes";
  const hasProb = customer.churn_probability !== null && customer.churn_probability !== undefined;
  const prob = Number(customer.churn_probability || 0);

  const getRiskBadge = (category) => {
    switch (category) {
      case "High":
        return <span className="badge badge-high"><ShieldAlert size={12} /> High Risk</span>;
      case "Medium":
        return <span className="badge badge-medium"><AlertTriangle size={12} /> Medium Risk</span>;
      default:
        return <span className="badge badge-low"><CheckCircle2 size={12} /> Low Risk</span>;
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
          <X size={20} />
        </button>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid var(--border-light)" }}>
          <div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.8, fontWeight: 700 }}>
              Customer Intelligence Profile
            </div>
            <div style={{ fontSize: 21, fontWeight: 800, color: "var(--navy)", display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
              <span style={{ fontFamily: "var(--font-mono)" }}>{customer.customer_id}</span>
              {hasProb && getRiskBadge(customer.risk_category)}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>Historical Churn Label</div>
            <div style={{ marginTop: 4 }}>
              {isChurn ? (
                <span className="badge badge-high">Churned</span>
              ) : (
                <span className="badge badge-low">Active Subscriber</span>
              )}
            </div>
          </div>
        </div>

        {hasProb && (
          <div style={{ background: "var(--bg-soft-blue)", border: "1px solid #C8DEFF", borderRadius: 10, padding: 16, marginBottom: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--navy)" }}>
                Gradient Boosting Model Score (Reference Estimate)
              </span>
              <span style={{ fontSize: 18, fontWeight: 800, color: prob > 60 ? "var(--danger)" : prob >= 30 ? "var(--warning)" : "var(--success)" }}>
                {prob.toFixed(1)}%
              </span>
            </div>
            <div style={{ width: "100%", height: 8, background: "#DCEBFF", borderRadius: 4, overflow: "hidden" }}>
              <div
                style={{
                  width: `${Math.min(prob, 100)}%`,
                  height: "100%",
                  background: prob > 60 ? "var(--danger)" : prob >= 30 ? "var(--gold)" : "var(--success)",
                  borderRadius: 4,
                }}
              />
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 18 }}>
          <div style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--royal)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <Clock size={14} /> Subscription
            </div>
            <div style={{ fontSize: 12.5, display: "flex", flexDirection: "column", gap: 5, color: "var(--text-secondary)" }}>
              <div>Tenure: <strong style={{ color: "var(--navy)" }}>{customer.tenure} months</strong></div>
              <div>Contract: <strong style={{ color: "var(--navy)" }}>{customer.contract}</strong></div>
              <div>Paperless: <strong style={{ color: "var(--navy)" }}>{customer.paperless_billing || "Yes"}</strong></div>
            </div>
          </div>

          <div style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--royal)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <CreditCard size={14} /> Billing
            </div>
            <div style={{ fontSize: 12.5, display: "flex", flexDirection: "column", gap: 5, color: "var(--text-secondary)" }}>
              <div>Monthly: <strong style={{ color: "var(--navy)" }}>${Number(customer.monthly_charges || 0).toFixed(2)}</strong></div>
              <div>Total: <strong style={{ color: "var(--navy)" }}>${Number(customer.total_charges || 0).toFixed(2)}</strong></div>
              <div>Payment: <strong style={{ color: "var(--navy)" }}>{customer.payment_method}</strong></div>
            </div>
          </div>

          <div style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--royal)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <Award size={14} /> Demographics
            </div>
            <div style={{ fontSize: 12.5, display: "flex", flexDirection: "column", gap: 5, color: "var(--text-secondary)" }}>
              <div>Gender: <strong style={{ color: "var(--navy)" }}>{customer.gender}</strong></div>
              <div>Senior: <strong style={{ color: "var(--navy)" }}>{customer.senior_citizen === 1 ? "Yes" : "No"}</strong></div>
              <div>Partner: <strong style={{ color: "var(--navy)" }}>{customer.partner}</strong></div>
              <div>Dependents: <strong style={{ color: "var(--navy)" }}>{customer.dependents}</strong></div>
            </div>
          </div>
        </div>

        <div style={{ background: "var(--bg-page)", border: "1px solid var(--border-light)", borderRadius: 8, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy)", marginBottom: 10 }}>
            Suggested Retention Actions
          </div>
          {customer.retention_recommendations && customer.retention_recommendations.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {customer.retention_recommendations.map((rec, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: "var(--text-secondary)" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--royal)", marginTop: 6, flexShrink: 0 }} />
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              Standard customer engagement and periodic check-ins recommended.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
