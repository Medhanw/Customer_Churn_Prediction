import React, { useState, useEffect } from "react";
import {
  Users,
  Shield,
  Headphones,
  FileText,
  Heart,
  Smartphone,
  Tv,
  CheckCircle2,
  XCircle,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from "recharts";
import { getCustomerSegments, getChurnByContract, getChurnByInternetService } from "../api/client";

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip">
        {label && <div className="custom-tooltip-title">{label}</div>}
        {payload.map((entry, index) => (
          <div key={`item-${index}`} className="custom-tooltip-row">
            <span>{entry.name}:</span>
            <span className="val">
              {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}
              {entry.unit || ""}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export default function Analytics() {
  const [segments, setSegments] = useState(null);
  const [contractData, setContractData] = useState([]);
  const [internetData, setInternetData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAnalytics() {
      try {
        setLoading(true);
        const [segRes, contractRes, internetRes] = await Promise.all([
          getCustomerSegments(),
          getChurnByContract(),
          getChurnByInternetService(),
        ]);
        setSegments(segRes.data);
        setContractData(contractRes.data);
        setInternetData(internetRes.data);
      } catch (err) {
        console.error("Failed to load customer segments:", err);
      } finally {
        setLoading(false);
      }
    }
    loadAnalytics();
  }, []);

  return (
    <div className="page-content">
      {/* Intro Header */}
      <div className="card" style={{ marginBottom: 24, background: "linear-gradient(135deg, #131620, #1A1E2C)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)" }}>
              Cohort & Demographic Behavioral Insights
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6, maxWidth: 750 }}>
              Investigate which customer demographics, product bundles, and add-on services have the highest correlation with attrition, enabling targeted cross-sell and retention campaigns.
            </div>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Benchmark Churn</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "var(--gold-primary)" }}>26.54%</div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Key Addon Services Comparison */}
      <div className="charts-grid-2">
        {/* Tech Support Adoption */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Headphones size={18} color="var(--gold-primary)" /> Tech Support Impact on Churn
              </div>
              <div className="card-subtitle">Customers without technical support experience a 41.6% churn rate</div>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segments?.tech_support || []} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="TechSupport" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="churn_rate" name="Churn Rate %" unit="%" radius={[4, 4, 0, 0]}>
                  {(segments?.tech_support || []).map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.TechSupport === "No" ? "var(--risk-high)" : entry.TechSupport === "Yes" ? "var(--risk-low)" : "var(--text-secondary)"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Online Security Adoption */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Shield size={18} color="var(--gold-primary)" /> Online Security Impact on Churn
              </div>
              <div className="card-subtitle">Active security subscribers retain at over 85% stability</div>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segments?.online_security || []} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="OnlineSecurity" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="churn_rate" name="Churn Rate %" unit="%" radius={[4, 4, 0, 0]}>
                  {(segments?.online_security || []).map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.OnlineSecurity === "No" ? "var(--risk-high)" : entry.OnlineSecurity === "Yes" ? "var(--risk-low)" : "var(--text-secondary)"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Demographics Breakdown */}
      <div className="charts-grid-3">
        {/* Senior Citizen Segment */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Senior Citizens</div>
              <div className="card-subtitle">Senior vs Non-Senior churn</div>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(segments?.senior_citizen || []).map((d) => ({
                  ...d,
                  label: d.SeniorCitizen === 1 ? "Senior (1)" : "Non-Senior (0)",
                }))}
                margin={{ top: 10, right: 20, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="churn_rate" name="Churn Rate %" fill="#FFC928" unit="%" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Partner Status */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Partner Status</div>
              <div className="card-subtitle">Has Partner vs Single</div>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segments?.partner || []} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="Partner" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="churn_rate" name="Churn Rate %" fill="#FFFFFF" unit="%" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Paperless Billing Segment */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Paperless Billing</div>
              <div className="card-subtitle">Electronic vs standard mail bill</div>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segments?.paperless_billing || []} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="PaperlessBilling" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="churn_rate" name="Churn Rate %" fill="#FFC928" unit="%" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Feature Correlation Takeaways */}
      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-title" style={{ marginBottom: 14 }}>
          Data-Driven Key Takeaways for Customer Retention
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
          <div style={{ background: "var(--bg-elevated)", padding: 16, borderRadius: 8, border: "1px solid var(--border-subtle)" }}>
            <div style={{ color: "var(--gold-primary)", fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
              Multi-Service Stickiness
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Customers with 3 or more add-on services (Online Backup, Security, Tech Support) show a churn rate under 14%, compared to 40%+ for single-service customers.
            </div>
          </div>

          <div style={{ background: "var(--bg-elevated)", padding: 16, borderRadius: 8, border: "1px solid var(--border-subtle)" }}>
            <div style={{ color: "var(--gold-primary)", fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
              Contract Duration Moat
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Two-year contracts exhibit an ultra-low 2.8% churn rate. Transitioning month-to-month customers to annual agreements is the single highest leverage retention tactic.
            </div>
          </div>

          <div style={{ background: "var(--bg-elevated)", padding: 16, borderRadius: 8, border: "1px solid var(--border-subtle)" }}>
            <div style={{ color: "var(--gold-primary)", fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
              Senior Citizen Engagement
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Senior citizen accounts churn at 41.7%, compared to 23.6% for non-seniors. Simplified billing, telephone customer service, and assisted tech support reduce attrition.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
