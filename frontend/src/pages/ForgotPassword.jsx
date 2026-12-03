import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, KeyRound, Info } from "lucide-react";
import { forgotPassword } from "../api/client";
import RetainlyLogo from "../components/RetainlyLogo";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [responseInfo, setResponseInfo] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResponseInfo(null);
    setLoading(true);

    try {
      const res = await forgotPassword({ email: email.trim() });
      setResponseInfo(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to process password reset request.");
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
          <h1>Recover Your Password</h1>
          <p>Request a password reset token for your account</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {responseInfo && (
          <div className="alert alert-info" style={{ flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <Info size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{responseInfo.message}</span>
            </div>

            {responseInfo.dev_reset_token && (
              <div style={{ width: "100%", background: "#FFFFFF", border: "1px solid #C5DCFE", borderRadius: 6, padding: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--navy)", marginBottom: 4 }}>
                  DEVELOPMENT RESET TOKEN (NOT EMAILED):
                </div>
                <code style={{ fontFamily: "var(--font-mono)", fontSize: 11.5, wordBreak: "break-all", color: "var(--royal)" }}>
                  {responseInfo.dev_reset_token}
                </code>
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: "100%", fontSize: 12.5, padding: "8px 12px" }}
                    onClick={() => navigate(`/reset-password?token=${encodeURIComponent(responseInfo.dev_reset_token)}`)}
                  >
                    Proceed to Reset Password
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="fp-email">Account Email</label>
            <input
              id="fp-email"
              type="email"
              className="form-input"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%", padding: "11px 18px" }}>
            <KeyRound size={16} />
            {loading ? "Generating Reset Token..." : "Generate Reset Token"}
          </button>
        </form>

        <div style={{ marginTop: 18, textAlign: "center", fontSize: 13, color: "var(--text-secondary)" }}>
          Already have a reset token?{" "}
          <Link to="/reset-password" style={{ color: "var(--royal)", fontWeight: 700 }}>
            Reset Password
          </Link>
        </div>
      </div>
    </div>
  );
}
