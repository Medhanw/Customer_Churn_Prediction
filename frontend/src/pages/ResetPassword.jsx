import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { clearStoredToken, resetPassword, validateResetToken } from "../api/client";
import RetainlyLogo from "../components/RetainlyLogo";

function evaluateStrength(pwd) {
  const checks = {
    length: pwd.length >= 8,
    letters: /[A-Za-z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    mixedCase: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd),
  };
  let score = 0;
  if (checks.length) score += 1;
  if (checks.letters && checks.number) score += 1;
  if (checks.mixedCase) score += 1;
  if (checks.special && pwd.length >= 10) score += 1;

  const labels = ["Weak", "Weak", "Fair", "Good", "Strong"];
  const colors = ["#DC2626", "#DC2626", "#D97706", "#3478F6", "#16A34A"];
  return {
    checks,
    score,
    label: pwd ? labels[score] : "Enter password",
    color: pwd ? colors[score] : "#CBD5E1",
    pct: pwd ? Math.max(20, score * 25) : 0,
  };
}

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get("token") || "";

  const [token, setToken] = useState(urlToken);
  const [tokenStatus, setTokenStatus] = useState(urlToken ? "checking" : "manual");
  const [tokenError, setTokenError] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!urlToken) return;
    let active = true;
    validateResetToken(urlToken)
      .then(() => {
        if (active) {
          setTokenStatus("valid");
          setTokenError("");
        }
      })
      .catch((err) => {
        if (active) {
          setTokenStatus("invalid");
          setTokenError(
            err.response?.data?.detail ||
              "This password reset link is invalid, expired, or has already been used."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [urlToken]);

  const strength = useMemo(() => evaluateStrength(newPassword), [newPassword]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!token.trim() || token.trim().length < 10) {
      setError("A valid password reset token is required. Open the link from your reset email.");
      return;
    }
    if (!strength.checks.length || !strength.checks.letters || !strength.checks.number) {
      setError("New password must be at least 8 characters and include both letters and numbers.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      clearStoredToken();
      setSuccess(
        res.data?.message ||
          "Your password has been successfully updated. You can now sign in using your new password."
      );
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : "Unable to reset password. The reset link may be invalid or expired."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div style={{ width: "100%", maxWidth: 460, marginBottom: 14 }}>
        <Link
          to="/login"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
            fontWeight: 600,
            color: "var(--navy)",
          }}
        >
          <ArrowLeft size={15} /> Back to Login
        </Link>
      </div>

      <div className="auth-card" style={{ maxWidth: 460 }}>
        <div className="auth-header">
          <Link to="/" style={{ display: "inline-flex", justifyContent: "center" }}>
            <RetainlyLogo size={36} />
          </Link>
          <h1>Reset Your Password</h1>
          <p>Choose a strong new password for your Retainly account</p>
        </div>

        {tokenStatus === "checking" && (
          <div className="alert alert-info">
            <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>Verifying your password reset link...</span>
          </div>
        )}

        {tokenStatus === "invalid" && !success && (
          <div className="alert alert-error" style={{ flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{tokenError}</span>
            </div>
            <Link to="/forgot-password" className="btn-secondary" style={{ width: "100%" }}>
              Request a New Reset Link
            </Link>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div>
            <div className="alert alert-success" role="status">
              <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{success}</span>
            </div>
            <Link to="/login" className="btn-primary" style={{ width: "100%", padding: "11px 18px" }}>
              Back to Login
            </Link>
          </div>
        ) : (
          tokenStatus !== "invalid" && (
            <form onSubmit={handleSubmit}>
              {!urlToken && (
                <div className="form-group">
                  <label className="form-label" htmlFor="rp-token">Reset Token</label>
                  <input
                    id="rp-token"
                    type="text"
                    className="form-input"
                    placeholder="Paste token from reset link"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="rp-new">New Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    id="rp-new"
                    type={showNew ? "text" : "password"}
                    className="form-input"
                    placeholder="Minimum 8 characters with letters & numbers"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={{ paddingRight: 40 }}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showNew ? "Hide new password" : "Show new password"}
                    onClick={() => setShowNew((v) => !v)}
                    style={{
                      position: "absolute",
                      right: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--text-muted)",
                    }}
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {/* Password Strength Indicator */}
                <div style={{ marginTop: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 4 }}>
                    <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>Password Strength</span>
                    <span style={{ color: strength.color, fontWeight: 700 }}>{strength.label}</span>
                  </div>
                  <div className="pwd-strength-track">
                    <div
                      className="pwd-strength-fill"
                      style={{ width: `${strength.pct}%`, background: strength.color }}
                    />
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6, fontSize: 11, color: "var(--text-muted)" }}>
                    <span style={{ color: strength.checks.length ? "#16A34A" : "var(--text-muted)" }}>
                      {strength.checks.length ? "✓" : "○"} 8+ chars
                    </span>
                    <span style={{ color: strength.checks.letters && strength.checks.number ? "#16A34A" : "var(--text-muted)" }}>
                      {strength.checks.letters && strength.checks.number ? "✓" : "○"} Letters & numbers
                    </span>
                    <span style={{ color: strength.checks.mixedCase ? "#16A34A" : "var(--text-muted)" }}>
                      {strength.checks.mixedCase ? "✓" : "○"} Upper & lowercase
                    </span>
                    <span style={{ color: strength.checks.special ? "#16A34A" : "var(--text-muted)" }}>
                      {strength.checks.special ? "✓" : "○"} Symbol
                    </span>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="rp-confirm">Confirm New Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    id="rp-confirm"
                    type={showConfirm ? "text" : "password"}
                    className="form-input"
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    style={{ paddingRight: 40 }}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    onClick={() => setShowConfirm((v) => !v)}
                    style={{
                      position: "absolute",
                      right: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--text-muted)",
                    }}
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={loading}
                style={{ width: "100%", padding: "11px 18px" }}
              >
                <KeyRound size={16} />
                {loading ? "Updating Password..." : "Reset Password"}
              </button>
            </form>
          )
        )}
      </div>
    </div>
  );
}
