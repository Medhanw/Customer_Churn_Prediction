import React, { useState, useEffect } from "react";
import {
  Search,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  RotateCcw,
} from "lucide-react";
import { getCustomers, getCustomerById, getDownloadCustomersUrl } from "../api/client";
import CustomerModal from "../components/CustomerModal";

export default function Directory() {
  const [customers, setCustomers] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [contractFilter, setContractFilter] = useState("All");
  const [internetFilter, setInternetFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [churnFilter, setChurnFilter] = useState("All");
  const [riskFilter, setRiskFilter] = useState("All");

  const [sortBy, setSortBy] = useState("customerID");
  const [sortOrder, setSortOrder] = useState("asc");

  const [loading, setLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const params = {
        page,
        page_size: pageSize,
        sort_by: sortBy,
        sort_order: sortOrder,
      };

      if (debouncedSearch) params.search = debouncedSearch;
      if (contractFilter !== "All") params.contract = contractFilter;
      if (internetFilter !== "All") params.internet_service = internetFilter;
      if (paymentFilter !== "All") params.payment_method = paymentFilter;
      if (churnFilter !== "All") params.churn_status = churnFilter;
      if (riskFilter !== "All") params.risk_category = riskFilter;

      const res = await getCustomers(params);
      setCustomers(res.data.customers);
      setTotalRecords(res.data.total_records);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      console.error("Failed to load customer records:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [page, pageSize, debouncedSearch, contractFilter, internetFilter, paymentFilter, churnFilter, riskFilter, sortBy, sortOrder]);

  const handleReset = () => {
    setSearch("");
    setDebouncedSearch("");
    setContractFilter("All");
    setInternetFilter("All");
    setPaymentFilter("All");
    setChurnFilter("All");
    setRiskFilter("All");
    setPage(1);
  };

  const openCustomer = async (id) => {
    try {
      const res = await getCustomerById(id);
      setSelectedCustomer(res.data);
    } catch (err) {
      console.error("Error opening customer detail:", err);
    }
  };

  const getExportUrl = () => {
    const params = {};
    if (contractFilter !== "All") params.contract = contractFilter;
    if (internetFilter !== "All") params.internet_service = internetFilter;
    if (paymentFilter !== "All") params.payment_method = paymentFilter;
    if (churnFilter !== "All") params.churn_status = churnFilter;
    if (riskFilter !== "All") params.risk_category = riskFilter;
    return getDownloadCustomersUrl(params);
  };

  return (
    <div className="page-content">
      {/* Search and Filters Bar */}
      <div className="card" style={{ marginBottom: 20, padding: 18 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "space-between" }}>
          {/* Search box */}
          <div style={{ position: "relative", minWidth: 280, flex: "1 1 280px" }}>
            <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search by Customer ID (e.g. 7590-VHVEG)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: "100%",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 8,
                padding: "9px 12px 9px 36px",
                color: "var(--text-primary)",
                fontSize: 13,
                outline: "none",
              }}
            />
          </div>

          {/* Quick Filters */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <select
              className="filter-select"
              value={contractFilter}
              onChange={(e) => { setContractFilter(e.target.value); setPage(1); }}
            >
              <option value="All">All Contracts</option>
              <option value="Month-to-month">Month-to-month</option>
              <option value="One year">One year</option>
              <option value="Two year">Two year</option>
            </select>

            <select
              className="filter-select"
              value={riskFilter}
              onChange={(e) => { setRiskFilter(e.target.value); setPage(1); }}
            >
              <option value="All">All Risk Tiers</option>
              <option value="High">High Risk (&gt;60%)</option>
              <option value="Medium">Medium Risk (30-60%)</option>
              <option value="Low">Low Risk (&lt;30%)</option>
            </select>

            <select
              className="filter-select"
              value={churnFilter}
              onChange={(e) => { setChurnFilter(e.target.value); setPage(1); }}
            >
              <option value="All">All Churn Status</option>
              <option value="Yes">Actual Churned</option>
              <option value="No">Active Retained</option>
            </select>

            <button className="btn-reset" onClick={handleReset} title="Reset all filters">
              <RotateCcw size={13} style={{ marginRight: 4, verticalAlign: "middle" }} />
              Reset
            </button>

            <a
              href={getExportUrl()}
              className="btn-primary"
              style={{ padding: "8px 14px", fontSize: 12.5, textDecoration: "none" }}
              download
            >
              <Download size={14} /> Export CSV
            </a>
          </div>
        </div>
      </div>

      {/* Customer Table */}
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Demographics</th>
              <th>Tenure</th>
              <th>Contract</th>
              <th>Internet</th>
              <th>Monthly Fee</th>
              <th>Total Charges</th>
              <th>Actual Churn</th>
              <th>Predicted Risk</th>
              <th style={{ textAlign: "center" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: 36, color: "var(--text-muted)" }}>
                  Loading customer records from dataset...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: 36, color: "var(--text-muted)" }}>
                  No customer records matched your filter criteria.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.customer_id}>
                  <td style={{ fontWeight: 700, fontFamily: "var(--font-mono)", color: "var(--gold-primary)" }}>
                    {c.customer_id}
                  </td>
                  <td style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    {c.gender}, {c.senior_citizen === 1 ? "Senior" : "Non-Senior"}
                  </td>
                  <td>{c.tenure} mo</td>
                  <td>{c.contract}</td>
                  <td>{c.internet_service}</td>
                  <td style={{ fontWeight: 600 }}>${Number(c.monthly_charges).toFixed(2)}</td>
                  <td style={{ color: "var(--text-secondary)" }}>${Number(c.total_charges).toFixed(2)}</td>
                  <td>
                    {c.actual_churn === "Yes" ? (
                      <span className="badge badge-churn">Churned</span>
                    ) : (
                      <span className="badge badge-retained">Active</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {c.risk_category === "High" ? (
                        <span className="badge badge-high"><ShieldAlert size={11} /> High</span>
                      ) : c.risk_category === "Medium" ? (
                        <span className="badge badge-medium"><AlertTriangle size={11} /> Med</span>
                      ) : (
                        <span className="badge badge-low"><CheckCircle size={11} /> Low</span>
                      )}
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {Number(c.churn_probability).toFixed(1)}%
                      </span>
                    </div>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <button
                      className="btn-secondary"
                      style={{ padding: "5px 10px", fontSize: 11.5 }}
                      onClick={() => openCustomer(c.customer_id)}
                      title="Inspect complete customer profile & retention actions"
                    >
                      <Eye size={13} /> View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="pagination-bar">
        <div>
          Showing{" "}
          <strong style={{ color: "var(--text-primary)" }}>
            {totalRecords > 0 ? (page - 1) * pageSize + 1 : 0}
          </strong>{" "}
          to{" "}
          <strong style={{ color: "var(--text-primary)" }}>
            {Math.min(page * pageSize, totalRecords)}
          </strong>{" "}
          of <strong style={{ color: "var(--gold-primary)" }}>{totalRecords.toLocaleString()}</strong> customer records
        </div>

        <div className="pagination-controls">
          <button
            className="pagination-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={14} style={{ verticalAlign: "middle" }} /> Previous
          </button>

          <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            Page {page} of {totalPages}
          </span>

          <button
            className="pagination-btn"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next <ChevronRight size={14} style={{ verticalAlign: "middle" }} />
          </button>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedCustomer && (
        <CustomerModal
          customer={selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
        />
      )}
    </div>
  );
}
