import React, { useState, useEffect } from "react";
import {
  Lightbulb,
  ShieldAlert,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Users,
  ArrowRight,
  CheckCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import { getRetentionInsights } from "../api/client";

export default function Retention() {
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadInsights() {
      try {
        setLoading(true);
        const res = await getRetentionInsights();
        setInsights(res.data);
      } catch (err) {
        console.error("Failed to load retention insights:", err);
      } finally {
        setLoading(false);
      }
    }
    loadInsights();
  }, []);

  const getSeverityBadge = (sev) => {
    switch (sev) {
      case "Critical":
        return <span className="badge badge-high" style={{ fontWeight: 700 }}><ShieldAlert size={12} /> Critical Priority</span>;
      case "High":
        return <span className="badge badge-medium" style={{ fontWeight: 700 }}><AlertTriangle size={12} /> High Priority</span>;
      case "Medium":
        return <span className="badge" style={{ background: "rgba(56, 189, 248, 0.15)", color: "#38BDF8", border: "1px solid rgba(56, 189, 248, 0.3)" }}>Medium Priority</span>;
      default:
        return <span className="badge badge-low">Standard Priority</span>;
    }
  };

  return (
    <div className="page-content">
      {/* Strategic Header */}
      <div className="card" style={{ marginBottom: 24, background: "linear-gradient(135deg, #131620, #1C2232)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>
              Data-Driven Retention Opportunities & Actionable Playbooks
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6, maxWidth: 800 }}>
              Calculated dynamically from the 7,043 customer accounts in the dataset. Each insight pinpoints a vulnerable cohort, quantifies revenue at risk, and outlines concrete customer success interventions.
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Opportunities Identified</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--gold-primary)" }}>{insights.length} Segments</div>
          </div>
        </div>
      </div>

      {/* Insight Cards Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))", gap: 20, marginBottom: 30 }}>
        {insights.map((item) => (
          <div key={item.id} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--gold-primary)", marginTop: 2, fontWeight: 600 }}>
                    Target: {item.segment}
                  </div>
                </div>
                {getSeverityBadge(item.severity)}
              </div>

              {/* Stats Bar */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, background: "var(--bg-elevated)", padding: 12, borderRadius: 8, margin: "14px 0" }}>
                <div>
                  <div style={{ fontSize: 10.5, color: "var(--text-muted)", textTransform: "uppercase" }}>Churn Rate</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--risk-high)", marginTop: 2 }}>
                    {item.churn_rate}%
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)" }}>vs 26.5% base</div>
                </div>

                <div>
                  <div style={{ fontSize: 10.5, color: "var(--text-muted)", textTransform: "uppercase" }}>Cohort Size</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>
                    {item.affected_customers.toLocaleString()}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{item.percentage_of_base}% of total base</div>
                </div>

                <div>
                  <div style={{ fontSize: 10.5, color: "var(--text-muted)", textTransform: "uppercase" }}>Est. MRR Saved</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--gold-primary)", marginTop: 2 }}>
                    ${item.potential_mrr_saved.toLocaleString()}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)" }}>monthly recovery</div>
                </div>
              </div>

              {/* Finding Description */}
              <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 14 }}>
                <strong>Finding:</strong> {item.finding}
              </div>
            </div>

            {/* Strategic Intervention Action */}
            <div style={{ background: "rgba(255, 201, 40, 0.08)", border: "1px solid rgba(255, 201, 40, 0.25)", padding: 12, borderRadius: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--gold-primary)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 4 }}>
                Recommended Strategic Action
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-primary)", lineHeight: 1.4 }}>
                {item.action}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Strategic Retention Playbooks Guide */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 16 }}>
          Retention Playbook Implementation Matrix
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
          <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold-primary)", marginBottom: 8 }}>
              1. Month-to-Month Contract Conversion
            </div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Trigger automated email and SMS prompts at month 3 and month 6 offering a 10% discount on a 1-year agreement, cutting churn vulnerability from 42.7% to 11.3%.
            </p>
          </div>

          <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold-primary)", marginBottom: 8 }}>
              2. Autopay Migration Campaign
            </div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Provide a one-time \$15 bill credit when electronic check users switch to credit card or automatic bank transfer, resolving payment friction and involuntary churn.
            </p>
          </div>

          <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold-primary)", marginBottom: 8 }}>
              3. Day 30-60-90 Onboarding Journey
            </div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Assign dedicated digital onboarding checklists during the first 90 days. First-year tenure accounts represent the majority of all churn volume.
            </p>
          </div>

          <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gold-primary)", marginBottom: 8 }}>
              4. Fiber Optic Care Bundle
            </div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Pair free 6-month Tech Support and Online Security trials for high-value Fiber Optic subscribers to protect their higher average \$80+ monthly contribution.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
