import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowUpDown,
} from "lucide-react";
import {
  getDatasetDirectory,
  downloadCustomersCsvBlob,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import NoDatasetState from "../components/NoDatasetState";

function triggerBlobDownload(blobData, filename) {
  const url = URL.createObjectURL(new Blob([blobData]));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Directory() {
  const { activeDatasetId } = useAuth();

  const [dynamicDir, setDynamicDir] = useState(null);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [churnFilter, setChurnFilter] = useState("All");
  const [sortBy, setSortBy] = useState("");
  const [sortOrder, setSortOrder] = useState("asc");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchRecords = useCallback(async () => {
    if (!activeDatasetId) return;
    try {
      const params = {
        page,
        page_size: pageSize,
        sort_order: sortOrder,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (churnFilter !== "All") params.churn_status = churnFilter;
      if (sortBy) params.sort_by = sortBy;

      const res = await getDatasetDirectory(activeDatasetId, params);
      setDynamicDir(res.data);
      setTotalRecords(res.data.total_records);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      console.error("Failed loading customer directory:", err);
    } finally {
      setLoading(false);
    }
  }, [activeDatasetId, page, pageSize, debouncedSearch, churnFilter, sortBy, sortOrder]);

  useEffect(() => {
    if (!activeDatasetId) return;
    let active = true;
    (async () => {
      if (active) {
        await fetchRecords();
      }
    })();
    return () => {
      active = false;
    };
  }, [activeDatasetId, fetchRecords]);

  if (!activeDatasetId) {
    return (
      <NoDatasetState
        title="No Dataset Selected for Customer Directory"
        message="Upload or select a customer dataset to search, filter, sort, and inspect records belonging to your dataset."
      />
    );
  }

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortOrder("asc");
    }
  };

  const handleReset = () => {
    setSearch("");
    setDebouncedSearch("");
    setChurnFilter("All");
    setSortBy("");
    setPage(1);
  };

  const handleExportCsv = async () => {
    try {
      const res = await downloadCustomersCsvBlob({ dataset_id: activeDatasetId });
      triggerBlobDownload(res.data, `retainly_dataset_${activeDatasetId}.csv`);
    } catch (err) {
      console.error("CSV export failed:", err);
    }
  };

  const idCol = dynamicDir?.customer_id_col;
  const churnCol = dynamicDir?.churn_target_col;
  const posLabel = dynamicDir?.positive_label;
  const hasChurnTarget = dynamicDir?.has_churn_target;
  const displayCols = (dynamicDir?.columns || []).filter((c) => c !== idCol && c !== churnCol).slice(0, 7);

  return (
    <div className="page-content">
      <div className="filter-toolbar">
        <div style={{ position: "relative", minWidth: 260, flex: "1 1 260px" }}>
          <Search size={15} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
          <input
            type="text"
            className="form-input"
            placeholder="Search records in selected dataset..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: 34, paddingTop: 7, paddingBottom: 7 }}
          />
        </div>

        {hasChurnTarget && (
          <select
            className="filter-select"
            value={churnFilter}
            onChange={(e) => { setChurnFilter(e.target.value); setPage(1); }}
          >
            <option value="All">All Historical Labels</option>
            <option value="Yes">Churned ({posLabel})</option>
            <option value="No">Retained ({dynamicDir?.negative_label || "Non-Churned"})</option>
          </select>
        )}

        <button type="button" className="btn-secondary" style={{ padding: "7px 12px", fontSize: 12.5 }} onClick={handleReset}>
          <RotateCcw size={13} /> Reset
        </button>

        <button type="button" className="btn-primary" style={{ padding: "7px 14px", fontSize: 12.5 }} onClick={handleExportCsv}>
          <Download size={14} /> Export CSV
        </button>
      </div>

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th onClick={() => idCol && handleSort(idCol)} style={{ cursor: idCol ? "pointer" : "default" }}>
                {idCol || "Record ID (Fallback)"} {idCol && <ArrowUpDown size={11} />}
              </th>
              {displayCols.map((col) => (
                <th key={col} onClick={() => handleSort(col)} style={{ cursor: "pointer" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {col} <ArrowUpDown size={11} />
                  </span>
                </th>
              ))}
              {hasChurnTarget && <th>Actual Historical Churn</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={displayCols.length + (hasChurnTarget ? 2 : 1)} style={{ textAlign: "center", padding: 34, color: "var(--text-muted)" }}>
                  Loading dataset records...
                </td>
              </tr>
            ) : (dynamicDir?.rows || []).length === 0 ? (
              <tr>
                <td colSpan={displayCols.length + (hasChurnTarget ? 2 : 1)} style={{ textAlign: "center", padding: 34, color: "var(--text-muted)" }}>
                  No records match your filters.
                </td>
              </tr>
            ) : (
              dynamicDir.rows.map((row, idx) => {
                const isPos = hasChurnTarget && String(row[churnCol] ?? "").trim() === String(posLabel ?? "").trim();
                return (
                  <tr key={idx}>
                    <td style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--navy)" }}>
                      {row._display_id}
                    </td>
                    {displayCols.map((col) => (
                      <td key={col}>
                        {row[col] === null || row[col] === undefined ? <span style={{ color: "var(--text-muted)" }}>null</span> : String(row[col])}
                      </td>
                    ))}
                    {hasChurnTarget && (
                      <td>
                        <span className={`badge ${isPos ? "badge-high" : "badge-low"}`}>
                          {row[churnCol] === null ? "Unknown" : String(row[churnCol])}
                        </span>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination-bar">
        <div>
          Showing <strong>{totalRecords > 0 ? (page - 1) * pageSize + 1 : 0}</strong>–
          <strong>{Math.min(page * pageSize, totalRecords)}</strong> of{" "}
          <strong style={{ color: "var(--navy)" }}>{totalRecords.toLocaleString()}</strong> records in{" "}
          <strong>{dynamicDir?.dataset_name}</strong>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className="pagination-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={14} /> Previous
          </button>
          <span style={{ fontSize: 12.5 }}>Page {page} of {totalPages}</span>
          <button
            type="button"
            className="pagination-btn"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
