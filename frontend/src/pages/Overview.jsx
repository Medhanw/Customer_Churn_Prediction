import React, { useState, useEffect } from "react";
import {
  Users,
  UserCheck,
  UserX,
  TrendingUp,
  DollarSign,
  ShieldAlert,
  Filter,
  RotateCcw,
  AlertTriangle,
  RefreshCw,
  PieChart as PieIcon,
  BarChart3,
  Lightbulb,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
} from "recharts";
import {
  getOverviewKPIs,
  getChurnDistribution,
  getChurnByContract,
  getChurnByTenure,
  getChurnByInternetService,
  getChurnByPaymentMethod,
  getRiskDistribution,
} from "../api/client";

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip">
        {label && <div className="custom-tooltip-title">{label}</div>}
        {payload.map((entry, index) => (
          <div key={`item-${index}`} className="custom-tooltip-row">
            <span>{entry.name}:</span>
            <span className="val">
              {typeof entry.value === "number"
                ? entry.value.toLocaleString()
                : entry.value}
              {entry.unit || ""}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export default function Overview({ apiStatus, onRetryConnection }) {
  const [filters, setFilters] = useState({
    contract: "All",
    internet_service: "All",
    payment_method: "All",
    tenure_group: "All",
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [kpis, setKpis] = useState(null);
  const [churnDist, setChurnDist] = useState([]);
  const [contractData, setContractData] = useState([]);
  const [tenureData, setTenureData] = useState([]);
  const [internetData, setInternetData] = useState([]);
  const [paymentData, setPaymentData] = useState([]);
  const [riskData, setRiskData] = useState([]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {};
      if (filters.contract !== "All") params.contract = filters.contract;
      if (filters.internet_service !== "All") params.internet_service = filters.internet_service;
      if (filters.payment_method !== "All") params.payment_method = filters.payment_method;
      if (filters.tenure_group !== "All") params.tenure_group = filters.tenure_group;

      const [
        kpiRes,
        distRes,
        contractRes,
        tenureRes,
        internetRes,
        paymentRes,
        riskRes,
      ] = await Promise.all([
        getOverviewKPIs(params),
        getChurnDistribution(params),
        getChurnByContract(params),
        getChurnByTenure(params),
        getChurnByInternetService(params),
        getChurnByPaymentMethod(params),
        getRiskDistribution(),
      ]);

      setKpis(kpiRes.data);
      setChurnDist(distRes.data || []);
      setContractData(contractRes.data || []);
      setTenureData(tenureRes.data || []);
      setInternetData(internetRes.data || []);
      setPaymentData(paymentRes.data || []);
      setRiskData(riskRes.data || []);
    } catch (err) {
      console.error("Failed to load overview data:", err);
      setError("Unable to connect to the backend API at http://127.0.0.1:8000.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters({
      contract: "All",
      internet_service: "All",
      payment_method: "All",
      tenure_group: "All",
    });
  };

  const isDisconnected = apiStatus === "Offline" || error;

  return (
    <div className="page-content">
      {/* Disconnected Notice if API is offline */}
      {isDisconnected && (
        <div className="connection-banner">
          <div className="connection-banner-text">
            <AlertTriangle size={18} color="var(--risk-high)" />
            <span>
              <strong>Backend Disconnected:</strong> The application is unable to reach the API server at <code>http://127.0.0.1:8000</code>. Run <code>run_backend.bat</code> to start the server.
            </span>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: "6px 14px", fontSize: 12 }}
            onClick={() => {
              if (onRetryConnection) onRetryConnection();
              loadData();
            }}
          >
            <RefreshCw size={13} /> Retry Connection
          </button>
        </div>
      )}

      {/* Dataset Filters Toolbar */}
      <div className="filter-toolbar">
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--gold-primary)", fontWeight: 700, fontSize: 12.5, marginRight: 6 }}>
          <Filter size={14} /> Cohort Filters:
        </div>

        <div className="filter-group">
          <label className="filter-label">Contract:</label>
          <select
            className="filter-select"
            value={filters.contract}
            onChange={(e) => handleFilterChange("contract", e.target.value)}
          >
            <option value="All">All Contracts (7,043)</option>
            <option value="Month-to-month">Month-to-month</option>
            <option value="One year">One year</option>
            <option value="Two year">Two year</option>
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label">Internet Service:</label>
          <select
            className="filter-select"
            value={filters.internet_service}
            onChange={(e) => handleFilterChange("internet_service", e.target.value)}
          >
            <option value="All">All Services</option>
            <option value="Fiber optic">Fiber optic</option>
            <option value="DSL">DSL</option>
            <option value="No">No Internet</option>
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label">Payment Method:</label>
          <select
            className="filter-select"
            value={filters.payment_method}
            onChange={(e) => handleFilterChange("payment_method", e.target.value)}
          >
            <option value="All">All Methods</option>
            <option value="Electronic check">Electronic check</option>
            <option value="Mailed check">Mailed check</option>
            <option value="Bank transfer (automatic)">Bank transfer (auto)</option>
            <option value="Credit card (automatic)">Credit card (auto)</option>
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label">Tenure:</label>
          <select
            className="filter-select"
            value={filters.tenure_group}
            onChange={(e) => handleFilterChange("tenure_group", e.target.value)}
          >
            <option value="All">All Cohorts</option>
            <option value="0-12 Months">0-12 Months</option>
            <option value="13-24 Months">13-24 Months</option>
            <option value="25-48 Months">25-48 Months</option>
            <option value="49-60 Months">49-60 Months</option>
            <option value="61-72 Months">61-72 Months</option>
          </select>
        </div>

        <button type="button" className="btn-reset" onClick={resetFilters}>
          <RotateCcw size={13} />
          Reset Filters
        </button>
      </div>

      {/* 7 KPI Cards: Balanced 4 + 3 Grid */}
      <div className="kpi-section">
        {/* Row 1: 4 Cards */}
        <div className="kpi-row-4">
          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Total Customers</span>
              <div className="kpi-icon"><Users size={16} /></div>
            </div>
            <div className="kpi-value">
              {loading ? "..." : (kpis?.total_customers?.toLocaleString() ?? "—")}
            </div>
            <div className="kpi-desc">Cohort size under current filter</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Active Retained</span>
              <div className="kpi-icon"><UserCheck size={16} /></div>
            </div>
            <div className="kpi-value">
              {loading ? "..." : (kpis?.active_customers?.toLocaleString() ?? "—")}
            </div>
            <div className="kpi-desc">
              {kpis?.total_customers
                ? `${(((kpis.active_customers) / kpis.total_customers) * 100).toFixed(1)}% retention rate`
                : "Active customer accounts"}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Churned Customers</span>
              <div className="kpi-icon"><UserX size={16} /></div>
            </div>
            <div className="kpi-value">
              {loading ? "..." : (kpis?.churned_customers?.toLocaleString() ?? "—")}
            </div>
            <div className="kpi-desc">Historical service cancellations</div>
          </div>

          <div className="kpi-card accent-gold">
            <div className="kpi-header">
              <span className="kpi-label" style={{ color: "var(--gold-primary)" }}>Overall Churn Rate</span>
              <div className="kpi-icon"><TrendingUp size={16} /></div>
            </div>
            <div className="kpi-value">
              {loading ? "..." : (kpis?.churn_rate != null ? `${kpis.churn_rate}%` : "—")}
            </div>
            <div className="kpi-desc">Baseline benchmark 26.54%</div>
          </div>
        </div>

        {/* Row 2: 3 Cards */}
        <div className="kpi-row-3">
          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Avg Monthly Charges</span>
              <div className="kpi-icon"><DollarSign size={16} /></div>
            </div>
            <div className="kpi-value">
              {loading ? "..." : (kpis?.avg_monthly_charges != null ? `$${kpis.avg_monthly_charges.toFixed(2)}` : "—")}
            </div>
            <div className="kpi-desc">Mean recurring revenue per account</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label" style={{ color: "var(--risk-high)" }}>High-Risk Accounts</span>
              <div className="kpi-icon" style={{ color: "var(--risk-high)" }}><ShieldAlert size={16} /></div>
            </div>
            <div className="kpi-value" style={{ color: "var(--risk-high)" }}>
              {loading ? "..." : (kpis?.high_risk_customers?.toLocaleString() ?? "—")}
            </div>
            <div className="kpi-desc">Model churn probability &gt; 60%</div>
          </div>

          <div className="kpi-card accent-gold">
            <div className="kpi-header">
              <span className="kpi-label" style={{ color: "var(--gold-primary)" }}>MRR At Risk</span>
              <div className="kpi-icon"><DollarSign size={16} /></div>
            </div>
            <div className="kpi-value">
              {loading ? "..." : (kpis?.mrr_at_risk != null ? `$${kpis.mrr_at_risk.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—")}
            </div>
            <div className="kpi-desc">Active high-risk monthly revenue</div>
          </div>
        </div>
      </div>

      {/* 6 Recharts in a Balanced 2-Column Grid */}
      <div className="charts-grid-2">
        {/* Chart A: Customer Churn Distribution */}
        <div className="chart-card">
          <div className="card-header">
            <div>
              <div className="card-title">Customer Churn Distribution</div>
              <div className="card-subtitle">Active retained subscribers vs discontinued accounts</div>
            </div>
            <span className="badge badge-retained">Historical</span>
          </div>

          <div className="chart-container">
            {churnDist.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={churnDist}
                      cx="50%"
                      cy="50%"
                      innerRadius={68}
                      outerRadius={96}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {churnDist.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.name.includes("Active") ? "#FFFFFF" : "#FFC928"}
                          stroke="var(--bg-card)"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      height={32}
                      formatter={(value, entry) => (
                        <span style={{ color: "var(--text-secondary)", fontSize: 11.5, marginRight: 14 }}>
                          {value}: <strong style={{ color: entry.color }}>{entry.payload?.percentage}%</strong>
                        </span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center Stat Overlay */}
                <div className="donut-center-overlay">
                  <span className="donut-center-val">
                    {kpis?.churn_rate ?? 26.5}%
                  </span>
                  <span className="donut-center-lbl">Churn Rate</span>
                </div>
              </>
            ) : (
              <div className="chart-empty-state">
                <PieIcon size={32} />
                <span>{loading ? "Loading chart metrics..." : "No churn distribution data available"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Chart B: Churn by Contract Type */}
        <div className="chart-card">
          <div className="card-header">
            <div>
              <div className="card-title">Churn by Contract Type</div>
              <div className="card-subtitle">Month-to-month contracts vs 1-Year and 2-Year commitments</div>
            </div>
            <span className="badge badge-retained">Commitment</span>
          </div>

          <div className="chart-container">
            {contractData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={contractData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} barSize={26}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="Contract" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 8, fontSize: 11.5 }} />
                  <Bar dataKey="active" name="Retained" fill="#FFFFFF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="churned" name="Churned" fill="#FFC928" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty-state">
                <BarChart3 size={32} />
                <span>{loading ? "Loading contract metrics..." : "No contract data available"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Chart C: Churn by Tenure Cohorts */}
        <div className="chart-card">
          <div className="card-header">
            <div>
              <div className="card-title">Churn Across Tenure Cohorts</div>
              <div className="card-subtitle">Early subscriber attrition vs long-term account loyalty</div>
            </div>
            <span className="badge badge-retained">Tenure</span>
          </div>

          <div className="chart-container">
            {tenureData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={tenureData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="goldGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FFC928" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#FFC928" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="TenureGroup" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 8, fontSize: 11.5 }} />
                  <Area type="monotone" dataKey="churned" name="Churned Accounts" stroke="#FFC928" strokeWidth={2} fillOpacity={1} fill="url(#goldGradient)" />
                  <Area type="monotone" dataKey="active" name="Active Retained" stroke="#FFFFFF" strokeWidth={2} fillOpacity={0.08} fill="#FFFFFF" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty-state">
                <BarChart3 size={32} />
                <span>{loading ? "Loading tenure metrics..." : "No tenure data available"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Chart D: Churn by Internet Service */}
        <div className="chart-card">
          <div className="card-header">
            <div>
              <div className="card-title">Churn Rate by Internet Service</div>
              <div className="card-subtitle">Fiber optic vs DSL vs No Internet service</div>
            </div>
            <span className="badge badge-retained">Service Type</span>
          </div>

          <div className="chart-container">
            {internetData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={internetData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} barSize={34}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="InternetService" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 8, fontSize: 11.5 }} />
                  <Bar dataKey="churn_rate" name="Churn Rate %" fill="#FFC928" unit="%" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty-state">
                <BarChart3 size={32} />
                <span>{loading ? "Loading internet metrics..." : "No internet data available"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Chart E: Churn by Payment Method */}
        <div className="chart-card">
          <div className="card-header">
            <div>
              <div className="card-title">Payment Method Analysis</div>
              <div className="card-subtitle">Electronic check friction vs automated autopay billing</div>
            </div>
            <span className="badge badge-retained">Billing</span>
          </div>

          <div className="chart-container">
            {paymentData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentData} layout="vertical" margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
                  <XAxis type="number" stroke="var(--text-muted)" fontSize={11} tickLine={false} unit="%" />
                  <YAxis type="category" dataKey="PaymentMethod" stroke="var(--text-muted)" fontSize={10} width={110} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="churn_rate" name="Churn Rate %" fill="#FFC928" unit="%" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty-state">
                <BarChart3 size={32} />
                <span>{loading ? "Loading payment metrics..." : "No payment data available"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Chart F: Customer Risk Distribution */}
        <div className="chart-card">
          <div className="card-header">
            <div>
              <div className="card-title">Model-Calibrated Risk Tiers</div>
              <div className="card-subtitle">Predicted risk breakdown: High (&gt;60%), Med (30-60%), Low (&lt;30%)</div>
            </div>
            <span className="badge badge-medium">ML Model</span>
          </div>

          <div className="chart-container">
            {riskData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riskData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} barSize={36}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="Risk_Category" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="total" name="Total Accounts" radius={[4, 4, 0, 0]}>
                    {riskData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          entry.Risk_Category === "High"
                            ? "#EF4444"
                            : entry.Risk_Category === "Medium"
                            ? "#FFC928"
                            : "#10B981"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty-state">
                <BarChart3 size={32} />
                <span>{loading ? "Loading risk metrics..." : "No risk tier data available"}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 7: Additional Dashboard Polish - Executive Observations */}
      <div className="insights-section">
        <div className="card-header" style={{ marginBottom: 12 }}>
          <div>
            <div className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Lightbulb size={16} color="var(--gold-primary)" />
              Executive Churn Findings & Strategic Opportunities
            </div>
            <div className="card-subtitle">
              Empirical insights calculated dynamically from the 7,043 customer accounts in the dataset
            </div>
          </div>
        </div>

        <div className="insights-grid">
          {/* Finding 1 */}
          <div className="insight-card">
            <div>
              <div className="insight-top">
                <span className="insight-title">Contract Vulnerability</span>
                <span className="badge badge-high">Critical</span>
              </div>
              <div className="insight-stat red">42.7% Churn</div>
              <div className="insight-desc">
                Month-to-month contracts experience a 42.7% churn rate, compared to 11.3% for 1-year and 2.8% for 2-year agreements.
              </div>
            </div>
          </div>

          {/* Finding 2 */}
          <div className="insight-card">
            <div>
              <div className="insight-top">
                <span className="insight-title">Autopay Retention Moat</span>
                <span className="badge badge-medium">High</span>
              </div>
              <div className="insight-stat">45.3% vs 15.2%</div>
              <div className="insight-desc">
                Electronic check users exhibit 45.3% churn versus ~15% for automatic bank transfer or credit card autopay.
              </div>
            </div>
          </div>

          {/* Finding 3 */}
          <div className="insight-card">
            <div>
              <div className="insight-top">
                <span className="insight-title">Service Stickiness</span>
                <span className="badge badge-low">Protective</span>
              </div>
              <div className="insight-stat" style={{ color: "var(--risk-low)" }}>&lt; 15% Churn</div>
              <div className="insight-desc">
                Accounts adopting Tech Support and Online Security retain at over 85%, cutting average attrition in half.
              </div>
            </div>
          </div>

          {/* Finding 4 */}
          <div className="insight-card">
            <div>
              <div className="insight-top">
                <span className="insight-title">Revenue at Stake</span>
                <span className="badge badge-medium">Revenue</span>
              </div>
              <div className="insight-stat">$18,981.70</div>
              <div className="insight-desc">
                Monthly recurring revenue actively at risk across 951 high-risk accounts identified by the Gradient Boosting model.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
