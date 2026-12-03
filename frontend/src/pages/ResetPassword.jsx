import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, ArrowLeft, KeyRound } from "lucide-react";
import { resetPassword } from "../api/client";
import RetainlyLogo from "../components/RetainlyLogo";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError("New password must be at least 8 characters and include letters and numbers.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccess(res.data.message || "Password reset successfully.");
      setTimeout(() => navigate("/login"), 1800);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Unable to reset password. Check token validity.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div style={{ width: "100%", maxWidth: 460, marginBottom: 14 }}>
        <Link to="/login" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--navy)" }}>
          <ArrowLeft size={15} /> Back to Sign In
        </Link>
      </div>

      <div className="auth-card" style={{ maxWidth: 460 }}>
        <div className="auth-header">
          <Link to="/" style={{ display: "inline-flex", justifyContent: "center" }}>
            <RetainlyLogo size={36} />
          </Link>
          <h1>Set New Password</h1>
          <p>Enter your reset token and choose a new password</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="alert alert-success">
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{success} Redirecting to sign in...</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="rp-token">Reset Token</label>
            <input
              id="rp-token"
              type="text"
              className="form-input"
              placeholder="Paste your reset token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rp-new">New Password</label>
            <input
              id="rp-new"
              type="password"
              className="form-input"
              placeholder="8+ chars, letters & numbers"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rp-confirm">Confirm New Password</label>
            <input
              id="rp-confirm"
              type="password"
              className="form-input"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%", padding: "11px 18px" }}>
            <KeyRound size={16} />
            {loading ? "Updating Password..." : "Reset Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
