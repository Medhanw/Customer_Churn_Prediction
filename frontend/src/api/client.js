import axios from "axios";

export const API_BASE_URL = "http://127.0.0.1:8000";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

export const checkHealth = () => api.get("/health");
export const getModelInfo = () => api.get("/model-info");

export const getOverviewKPIs = (params = {}) => api.get("/analytics/overview", { params });
export const getChurnDistribution = (params = {}) => api.get("/analytics/churn-distribution", { params });
export const getChurnByContract = (params = {}) => api.get("/analytics/contract", { params });
export const getChurnByTenure = (params = {}) => api.get("/analytics/tenure", { params });
export const getChurnByInternetService = (params = {}) => api.get("/analytics/internet-service", { params });
export const getChurnByPaymentMethod = (params = {}) => api.get("/analytics/payment-method", { params });
export const getMonthlyChargesDistribution = (params = {}) => api.get("/analytics/monthly-charges", { params });
export const getRiskDistribution = () => api.get("/analytics/risk-distribution");
export const getCustomerSegments = () => api.get("/analytics/customer-segments");

export const getRetentionInsights = () => api.get("/retention/insights");

export const getCustomers = (params = {}) => api.get("/customers", { params });
export const getCustomerById = (id) => api.get(`/customers/${id}`);

export const predictCustomer = (payload) => api.post("/predict", payload);

export const predictBatch = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post("/predict/batch", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
};

export const getDownloadCustomersUrl = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return `${API_BASE_URL}/reports/download/customers${query ? `?${query}` : ""}`;
};

export const getDownloadAnalyticsUrl = () => `${API_BASE_URL}/reports/download/analytics`;
export const getDownloadPdfUrl = () => `${API_BASE_URL}/reports/generate-pdf`;

export default api;
