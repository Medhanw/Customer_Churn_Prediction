import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { forgotPassword } from "../api/client";
import RetainlyLogo from "../components/RetainlyLogo";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setError("Please enter a valid registered email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await forgotPassword({ email: trimmed });
      setSuccessMsg(
        res.data?.message ||
          "If an account exists for this email address, you will receive a password reset link shortly."
      );
    } catch (err) {
      if (!err.response) {
        setError(
          "Cannot reach the Retainly backend API server. Verify the backend is running on port 8000 (or via Docker) and try again."
        );
      } else {
        const detail = err.response?.data?.detail;
        setError(
          typeof detail === "string"
            ? detail
            : "Unable to process password reset request right now. Please try again later."
        );
      }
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
          <h1>Forgot your password?</h1>
          <p>
            Don&apos;t worry. Enter the email address associated with your Retainly account and we&apos;ll send you a secure password reset link.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="alert alert-success" role="status">
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="fp-email">
              Registered Email Address
            </label>
            <input
              id="fp-email"
              type="email"
              className="form-input"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ width: "100%", padding: "11px 18px" }}
          >
            <Mail size={16} />
            {loading ? "Sending Reset Link..." : "Send Reset Link"}
          </button>
        </form>

        <div style={{ marginTop: 18, textAlign: "center", fontSize: 13, color: "var(--text-secondary)" }}>
          Remember your password?{" "}
          <Link to="/login" style={{ color: "var(--royal)", fontWeight: 700 }}>
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
