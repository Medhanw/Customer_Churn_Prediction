import React from "react";
import { X, CheckCircle, AlertTriangle, ShieldAlert, Award, CreditCard, Clock, Phone, Globe } from "lucide-react";

export default function CustomerModal({ customer, onClose }) {
  if (!customer) return null;

  const isChurn = customer.actual_churn === "Yes";
  const prob = Number(customer.churn_probability || 0);

  const getRiskBadge = (category) => {
    switch (category) {
      case "High":
        return <span className="badge badge-high"><ShieldAlert size={12} /> High Risk</span>;
      case "Medium":
        return <span className="badge badge-medium"><AlertTriangle size={12} /> Medium Risk</span>;
      default:
        return <span className="badge badge-low"><CheckCircle size={12} /> Low Risk</span>;
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>
          <X size={20} />
        </button>

        {/* Modal Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, paddingBottom: 16, borderBottom: "1px solid var(--border-subtle)" }}>
          <div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 1 }}>
              Customer Intelligence Profile
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
              {customer.customer_id}
              {getRiskBadge(customer.risk_category)}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Actual Churn Status</div>
            <div style={{ marginTop: 4 }}>
              {isChurn ? (
                <span className="badge badge-churn">Churned</span>
              ) : (
                <span className="badge badge-retained">Active Subscriber</span>
              )}
            </div>
          </div>
        </div>

        {/* Model Risk & Probability Gauge */}
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: 10, padding: 18, marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>
              Model-Estimated Churn Probability
            </span>
            <span style={{ fontSize: 18, fontWeight: 800, color: prob > 60 ? "var(--risk-high)" : prob >= 30 ? "var(--gold-primary)" : "var(--risk-low)" }}>
              {prob.toFixed(1)}%
            </span>
          </div>
          <div style={{ width: "100%", height: 8, background: "var(--bg-elevated)", borderRadius: 4, overflow: "hidden" }}>
            <div
              style={{
                width: `${Math.min(prob, 100)}%`,
                height: "100%",
                background: prob > 60 ? "var(--risk-high)" : prob >= 30 ? "var(--gold-primary)" : "var(--risk-low)",
                borderRadius: 4,
                transition: "width 0.4s ease",
              }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
            <span>0% (Safe)</span>
            <span>30% (Medium)</span>
            <span>60% (High Risk)</span>
            <span>100%</span>
          </div>
        </div>

        {/* 3-Column Attributes Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 20 }}>
          {/* Account Details */}
          <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold-primary)", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <Clock size={14} /> Subscription
            </div>
            <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 6, color: "var(--text-secondary)" }}>
              <div>Tenure: <strong style={{ color: "var(--text-primary)" }}>{customer.tenure} months</strong></div>
              <div>Contract: <strong style={{ color: "var(--text-primary)" }}>{customer.contract}</strong></div>
              <div>Paperless: <strong style={{ color: "var(--text-primary)" }}>{customer.paperless_billing || "Yes"}</strong></div>
            </div>
          </div>

          {/* Billing Info */}
          <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold-primary)", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <CreditCard size={14} /> Financials
            </div>
            <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 6, color: "var(--text-secondary)" }}>
              <div>Monthly: <strong style={{ color: "var(--text-primary)" }}>${Number(customer.monthly_charges || 0).toFixed(2)}</strong></div>
              <div>Total Charges: <strong style={{ color: "var(--text-primary)" }}>${Number(customer.total_charges || 0).toFixed(2)}</strong></div>
              <div>Payment: <strong style={{ color: "var(--text-primary)" }}>{customer.payment_method}</strong></div>
            </div>
          </div>

          {/* Demographics */}
          <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold-primary)", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <Award size={14} /> Demographics
            </div>
            <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 6, color: "var(--text-secondary)" }}>
              <div>Gender: <strong style={{ color: "var(--text-primary)" }}>{customer.gender}</strong></div>
              <div>Senior Citizen: <strong style={{ color: "var(--text-primary)" }}>{customer.senior_citizen === 1 ? "Yes" : "No"}</strong></div>
              <div>Partner: <strong style={{ color: "var(--text-primary)" }}>{customer.partner}</strong></div>
              <div>Dependents: <strong style={{ color: "var(--text-primary)" }}>{customer.dependents}</strong></div>
            </div>
          </div>
        </div>

        {/* Tailored Retention Playbook */}
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: 10, padding: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", marginBottom: 12 }}>
            Recommended Strategic Retention Actions
          </div>
          {customer.retention_recommendations && customer.retention_recommendations.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {customer.retention_recommendations.map((rec, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: "var(--text-secondary)" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--gold-primary)", marginTop: 6, flexShrink: 0 }} />
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              Standard quarterly engagement and service health checks recommended.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
