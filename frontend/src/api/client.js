import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const TOKEN_STORAGE_KEY = "retainly_access_token";

export function getStoredToken() {
  return (
    localStorage.getItem(TOKEN_STORAGE_KEY) ||
    sessionStorage.getItem(TOKEN_STORAGE_KEY) ||
    null
  );
}

export function setStoredToken(token, rememberMe = false) {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  if (token) {
    if (rememberMe) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  }
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// System & Health
export const checkHealth = () => api.get("/health");
export const getModelInfo = () => api.get("/model-info");

// Auth
export const registerUser = (payload) => api.post("/auth/register", payload);
export const loginUser = (payload) => api.post("/auth/login", payload);
export const logoutUser = () => api.post("/auth/logout");
export const getCurrentUser = () => api.get("/auth/me");
export const forgotPassword = (payload) => api.post("/auth/forgot-password", payload);
export const validateResetToken = (token) =>
  api.get("/auth/reset-password/validate", { params: { token } });
export const resetPassword = (payload) => api.post("/auth/reset-password", payload);

// User Profile & Preferences
export const getUserProfile = () => api.get("/users/profile");
export const updateUserProfile = (payload) => api.put("/users/profile", payload);
export const updateUserPreferences = (payload) => api.put("/users/preferences", payload);
export const changePassword = (payload) => api.put("/users/password", payload);

// Dataset Studio & Dynamic Evaluation
export const uploadDataset = (file, name, onUploadProgress) => {
  const formData = new FormData();
  formData.append("file", file);
  if (name) formData.append("name", name);
  return api.post("/datasets/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress,
  });
};
export const listDatasets = () => api.get("/datasets");
export const getDatasetDetails = (id, previewLimit = 50) =>
  api.get(`/datasets/${id}`, { params: { preview_limit: previewLimit } });
export const updateDatasetMapping = (id, payload) =>
  api.put(`/datasets/${id}/mapping`, payload);
export const getDatasetAnalytics = (id) => api.get(`/datasets/${id}/analytics`);
export const getDatasetModelEvaluation = (id) =>
  api.get(`/datasets/${id}/model-evaluation`);
export const getDatasetDirectory = (id, params = {}) =>
  api.get(`/datasets/${id}/directory`, { params });
export const checkDatasetModelCompatibility = (id) =>
  api.get(`/datasets/${id}/model-compatibility`);
export const runDatasetBatchPrediction = (id) =>
  api.post(`/datasets/${id}/predict-batch`);
export const deleteDataset = (id) => api.delete(`/datasets/${id}`);

// Dataset-scoped Insights & Overview
export const getOverviewKPIs = (params = {}) =>
  api.get("/analytics/overview", { params });
export const getRetentionInsights = (params = {}) =>
  api.get("/retention/insights", { params });

// Predictions (Individual & Compatible Batch)
export const predictCustomer = (payload) => api.post("/predict", payload);
export const predictBatch = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post("/predict/batch", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// Reports (Strictly dataset-scoped)
export const listReportHistory = (params = {}) =>
  api.get("/reports/history", { params });
export const generateAndSaveReport = (payload) => api.post("/reports/generate", payload);
export const downloadReportBlob = (reportId) =>
  api.get(`/reports/${reportId}/download`, { responseType: "blob" });
export const downloadCustomersCsvBlob = (params = {}) =>
  api.get("/reports/download/customers", { params, responseType: "blob" });
export const downloadAnalyticsCsvBlob = (params = {}) =>
  api.get("/reports/download/analytics", { params, responseType: "blob" });
export const downloadPdfReportBlob = (params = {}) =>
  api.get("/reports/generate-pdf", { params, responseType: "blob" });

// Retainly AI Data Intelligence Assistant
export const getAssistantStatus = (datasetId = null) =>
  api.get("/assistant/status", { params: datasetId ? { dataset_id: datasetId } : {} });
export const listAssistantConversations = (datasetId = null) =>
  api.get("/assistant/conversations", { params: datasetId ? { dataset_id: datasetId } : {} });
export const createAssistantConversation = (payload) =>
  api.post("/assistant/conversations", payload);
export const getAssistantConversation = (conversationId) =>
  api.get(`/assistant/conversations/${conversationId}`);
export const renameAssistantConversation = (conversationId, payload) =>
  api.patch(`/assistant/conversations/${conversationId}`, payload);
export const deleteAssistantConversation = (conversationId) =>
  api.delete(`/assistant/conversations/${conversationId}`);
export const sendAssistantMessage = (payload) =>
  api.post("/assistant/chat", payload, { timeout: 60000 });

export async function streamAssistantMessage(payload, { onChunk, onDone } = {}) {
  const token = getStoredToken();
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}/assistant/chat/stream`, {
    method: "POST",
    headers,
    credentials: "include",
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let detail = "Unable to generate AI assistant response.";
    try {
      const errJson = await response.json();
      detail = errJson?.detail || detail;
    } catch {
      // ignore non-JSON error
    }
    const err = new Error(detail);
    err.status = response.status;
    throw err;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let finalPayload = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      try {
        const evt = JSON.parse(jsonStr);
        if (evt.type === "chunk" && evt.text && onChunk) {
          onChunk(evt.text);
        } else if (evt.type === "done") {
          finalPayload = evt.payload;
          if (onDone) onDone(evt.payload);
        }
      } catch {
        // ignore partial line
      }
    }
  }
  return finalPayload;
}

export default api;
