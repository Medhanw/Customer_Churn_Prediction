/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  checkHealth,
  clearStoredToken,
  getCurrentUser,
  listDatasets,
  loginUser,
  logoutUser,
  registerUser,
  setStoredToken,
  updateUserPreferences,
} from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [apiStatus, setApiStatus] = useState("Checking...");
  const [datasets, setDatasets] = useState([]);
  const [activeDatasetId, setActiveDatasetId] = useState(null);

  const verifyApiHealth = useCallback(async () => {
    try {
      const res = await checkHealth();
      setApiStatus(res.data?.status === "Healthy" ? "Online" : "Offline");
    } catch {
      setApiStatus("Offline");
    }
  }, []);

  const refreshDatasets = useCallback(async () => {
    try {
      const res = await listDatasets();
      const list = res.data || [];
      setDatasets(list);
      setActiveDatasetId((prev) => (prev && list.some((d) => d.id === prev) ? prev : null));
      return list;
    } catch {
      setDatasets([]);
      setActiveDatasetId(null);
      return [];
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await getCurrentUser();
      setUser(res.data);
      const list = await refreshDatasets();
      const savedId = res.data?.active_dataset_id ?? null;
      const validSaved = savedId && list.some((d) => d.id === savedId) ? savedId : null;
      setActiveDatasetId(validSaved);
    } catch {
      setUser(null);
      setDatasets([]);
      setActiveDatasetId(null);
    } finally {
      setAuthLoading(false);
    }
  }, [refreshDatasets]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await checkHealth();
        if (active) setApiStatus(res.data?.status === "Healthy" ? "Online" : "Offline");
      } catch {
        if (active) setApiStatus("Offline");
      }
      try {
        const uRes = await getCurrentUser();
        const dRes = await listDatasets();
        const list = dRes.data || [];
        if (active) {
          setUser(uRes.data);
          setDatasets(list);
          const savedId = uRes.data?.active_dataset_id ?? null;
          const validSaved = savedId && list.some((d) => d.id === savedId) ? savedId : null;
          setActiveDatasetId(validSaved);
        }
      } catch {
        if (active) {
          setUser(null);
          setDatasets([]);
          setActiveDatasetId(null);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    const timer = setInterval(verifyApiHealth, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [verifyApiHealth]);

  const login = async (email, password, rememberMe = false) => {
    const res = await loginUser({ email, password, remember_me: rememberMe });
    setStoredToken(res.data.access_token, rememberMe);
    setUser(res.data.user);
    const list = await refreshDatasets();
    const savedId = res.data.user?.active_dataset_id ?? null;
    setActiveDatasetId(savedId && list.some((d) => d.id === savedId) ? savedId : null);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await registerUser(payload);
    setStoredToken(res.data.access_token, false);
    setUser(res.data.user);
    setDatasets([]);
    setActiveDatasetId(null);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch {
      // ignore network failure on logout
    }
    clearStoredToken();
    setUser(null);
    setDatasets([]);
    setActiveDatasetId(null);
  };

  const selectActiveDataset = useCallback(async (datasetIdOrNull) => {
    const normalized =
      datasetIdOrNull === "" || datasetIdOrNull === null || datasetIdOrNull === undefined
        ? null
        : Number(datasetIdOrNull);
    setActiveDatasetId(normalized);
    try {
      const res = await updateUserPreferences({ active_dataset_id: normalized });
      setUser(res.data);
    } catch {
      // keep local state if preference update fails
    }
  }, []);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId) || null,
    [datasets, activeDatasetId]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        apiStatus,
        verifyApiHealth,
        datasets,
        activeDatasetId,
        activeDataset,
        selectActiveDataset,
        refreshDatasets,
        refreshUser,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
