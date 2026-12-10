import { useEffect, useState } from "react";
import {
  User,
  Lock,
  Database,
  Cpu,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Save,
} from "lucide-react";
import {
  changePassword,
  getModelInfo,
  setStoredToken,
  updateUserProfile,
} from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Settings() {
  const { user, refreshUser, datasets, activeDatasetId, activeDataset, selectActiveDataset, logout } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [organization, setOrganization] = useState(user?.organization || "");
  const [role, setRole] = useState(user?.role || "Analytics Member");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdErr, setPwdErr] = useState("");

  const [modelInfo, setModelInfo] = useState(null);

  useEffect(() => {
    getModelInfo()
      .then((res) => setModelInfo(res.data))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg("");
    setProfileErr("");
    try {
      await updateUserProfile({
        full_name: fullName.trim(),
        organization: organization.trim(),
        role: role.trim(),
      });
      await refreshUser();
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(err.response?.data?.detail || "Failed to update profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg("");
    setPwdErr("");

    if (newPassword !== confirmPassword) {
      setPwdErr("New password and confirmation do not match.");
      return;
    }
    setPwdSaving(true);
    try {
      const res = await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      if (res.data?.access_token) {
        setStoredToken(res.data.access_token, Boolean(localStorage.getItem("retainly_access_token")));
      }
      setPwdMsg(res.data.message || "Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      const detail = err.response?.data?.detail;
      setPwdErr(typeof detail === "string" ? detail : "Unable to update password.");
    } finally {
      setPwdSaving(false);
    }
  };

  const activeEval = activeDataset?.evaluation;

  return (
    <div className="page-content">
      <div className="charts-grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title"><User size={17} color="var(--royal)" /> Profile &amp; Account</div>
              <div className="card-subtitle">
                Account created: {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}
              </div>
            </div>
            <span className="badge badge-blue">User #{user?.id}</span>
          </div>

          {profileErr && <div className="alert alert-error"><AlertCircle size={16} /><span>{profileErr}</span></div>}
          {profileMsg && <div className="alert alert-success"><CheckCircle2 size={16} /><span>{profileMsg}</span></div>}

          <form onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-input" value={user?.email || ""} disabled style={{ background: "var(--bg-page)" }} />
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input type="text" className="form-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Organization</label>
              <input type="text" className="form-input" value={organization} onChange={(e) => setOrganization(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Workspace Role</label>
              <input type="text" className="form-input" value={role} onChange={(e) => setRole(e.target.value)} />
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <button type="submit" className="btn-primary" disabled={profileSaving}>
                <Save size={15} /> {profileSaving ? "Saving..." : "Save Profile"}
              </button>
              <button type="button" className="btn-danger-outline" onClick={logout}>
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title"><Lock size={17} color="var(--royal)" /> Security &amp; Password</div>
              <div className="card-subtitle">Passwords are hashed with Argon2</div>
            </div>
          </div>

          {pwdErr && <div className="alert alert-error"><AlertCircle size={16} /><span>{pwdErr}</span></div>}
          {pwdMsg && <div className="alert alert-success"><CheckCircle2 size={16} /><span>{pwdMsg}</span></div>}

          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label className="form-label">Current Password</label>
              <input type="password" className="form-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input type="password" className="form-input" placeholder="8+ chars, letters & numbers" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm New Password</label>
              <input type="password" className="form-input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </div>

            <button type="submit" className="btn-primary" disabled={pwdSaving}>
              <Lock size={15} /> {pwdSaving ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>

      <div className="charts-grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title"><Database size={17} color="var(--royal)" /> Active Workspace Dataset</div>
              <div className="card-subtitle">Persist your active dataset across Overview, Analytics, Directory, and Reports</div>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Selected Dataset</label>
            <select
              className="form-select"
              value={activeDatasetId ?? ""}
              onChange={(e) => selectActiveDataset(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">No dataset selected (Welcome Home)</option>
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name} ({ds.row_count.toLocaleString()} rows)
                </option>
              ))}
            </select>
          </div>
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            Selecting &quot;No dataset selected (Home)&quot; restores the Retainly Welcome Dashboard.
          </p>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title"><Cpu size={17} color="var(--royal)" /> Retainly Platform &amp; ML Engine</div>
              <div className="card-subtitle">Turn Customer Data Into Intelligence.</div>
            </div>
            <span className="badge badge-gold">Retainly 2.0</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 12.5 }}>
            <div style={{ background: "var(--bg-page)", padding: 10, borderRadius: 6 }}>
              <span style={{ color: "var(--text-muted)" }}>Algorithm:</span>{" "}
              <strong style={{ color: "var(--navy)" }}>{modelInfo?.model_name || "Gradient Boosting"}</strong>
            </div>
            <div style={{ background: "var(--bg-page)", padding: 10, borderRadius: 6 }}>
              <span style={{ color: "var(--text-muted)" }}>Required Schema:</span>{" "}
              <strong style={{ color: "var(--navy)" }}>{modelInfo?.n_features || 26} features (19 raw)</strong>
            </div>
            <div style={{ background: "var(--bg-page)", padding: 10, borderRadius: 6, gridColumn: "1 / -1" }}>
              <span style={{ color: "var(--text-muted)" }}>Active Dataset Evaluation:</span>{" "}
              <strong style={{ color: "var(--navy)" }}>
                {!activeDataset
                  ? "No dataset selected"
                  : activeEval?.available
                  ? `${activeDataset.name} — Accuracy ${(Number(activeEval.metrics.accuracy) * 100).toFixed(2)}%, F1 ${Number(activeEval.metrics.f1_score).toFixed(4)} (${activeEval.evaluation_sample_count} samples)`
                  : `${activeDataset.name} — ${activeEval?.reason || "Evaluation unavailable"}`}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
