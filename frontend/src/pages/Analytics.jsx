import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Info, Sparkles } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { getDatasetAnalytics } from "../api/client";
import { useAuth } from "../context/AuthContext";
import NoDatasetState from "../components/NoDatasetState";
import ModelPerformancePanel from "../components/ModelPerformancePanel";

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip">
        {label && <div className="custom-tooltip-title">{label}</div>}
        {payload.map((entry, idx) => (
          <div key={idx} className="custom-tooltip-row">
            <span>{entry.name}:</span>
            <strong>
              {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}
              {entry.unit || ""}
            </strong>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export default function Analytics() {
  const { activeDatasetId } = useAuth();
  const [dynamicData, setDynamicData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeDatasetId) {
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await getDatasetAnalytics(activeDatasetId);
        if (active) setDynamicData(res.data);
      } catch (err) {
        console.error("Failed loading analytics:", err);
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
        title="No Dataset Selected for Analytics"
        message="Upload or select a customer dataset to explore segment distributions, numerical comparisons, and model evaluation."
      />
    );
  }

  if (loading || !dynamicData) {
    return (
      <div className="page-content">
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
          Loading analytics for selected dataset...
        </div>
      </div>
    );
  }

  const hasTarget = dynamicData.kpis?.has_churn_target;

  return (
    <div className="page-content">
      <div className="alert alert-info" style={{ marginBottom: 20, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Showing customer analytics for <strong>{dynamicData.dataset.name}</strong> ({dynamicData.kpis.total_customers.toLocaleString()} records). Observed segment differences reflect statistical correlations, not proven causation.
          </span>
        </div>
        <Link to="/app/assistant" className="btn-primary" style={{ padding: "6px 12px", fontSize: 12 }}>
          <Sparkles size={13} /> Ask Retainly AI
        </Link>
      </div>

      {/* Categorical Segment Charts */}
      <div className="charts-grid-2">
        {(dynamicData.categorical_analyses || []).map((cat) => (
          <div key={cat.column} className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Segment: {cat.column}</div>
                <div className="card-subtitle">
                  {hasTarget ? "Observed churn rate (%) by category" : "Category count distribution"}
                </div>
              </div>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cat.categories}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                  <XAxis dataKey="category" stroke="#6B7280" fontSize={11} />
                  <YAxis stroke="#6B7280" fontSize={11} unit={hasTarget ? "%" : ""} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  {hasTarget ? (
                    <Bar dataKey="churn_rate" name="Churn Rate %" fill="#3478F6" unit="%" radius={[4, 4, 0, 0]} />
                  ) : (
                    <Bar dataKey="total" name="Record Count" fill="#123B68" radius={[4, 4, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>

      {/* Numerical Feature Summaries */}
      {dynamicData.numerical_analyses?.length > 0 && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="card-header">
            <div>
              <div className="card-title">Numerical Feature Summary</div>
              <div className="card-subtitle">
                {hasTarget ? "Mean & median statistics including retained vs. churned comparison" : "Descriptive statistics across numerical columns"}
              </div>
            </div>
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Mean</th>
                  <th>Median</th>
                  <th>Min</th>
                  <th>Max</th>
                  {hasTarget && <th>Churned Mean</th>}
                  {hasTarget && <th>Retained Mean</th>}
                </tr>
              </thead>
              <tbody>
                {dynamicData.numerical_analyses.map((num) => (
                  <tr key={num.column}>
                    <td style={{ fontWeight: 700, color: "var(--navy)" }}>{num.column}</td>
                    <td>{num.stats.mean}</td>
                    <td>{num.stats.median}</td>
                    <td>{num.stats.min}</td>
                    <td>{num.stats.max}</td>
                    {hasTarget && <td style={{ color: "var(--danger)", fontWeight: 700 }}>{num.comparison?.churned_mean ?? "N/A"}</td>}
                    {hasTarget && <td style={{ color: "var(--success)", fontWeight: 700 }}>{num.comparison?.retained_mean ?? "N/A"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dynamic Model Performance */}
      <ModelPerformancePanel evaluation={dynamicData.model_evaluation} />
    </div>
  );
}
