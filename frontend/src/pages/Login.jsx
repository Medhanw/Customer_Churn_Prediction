import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, AlertCircle, ArrowLeft, LogIn } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import RetainlyLogo from "../components/RetainlyLogo";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || "/app/overview";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password, rememberMe);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Sign in failed. Please check your credentials and verify the backend server is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div style={{ width: "100%", maxWidth: 440, marginBottom: 14 }}>
        <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--navy)" }}>
          <ArrowLeft size={15} /> Back to Retainly Home
        </Link>
      </div>

      <div className="auth-card">
        <div className="auth-header">
          <Link to="/" style={{ display: "inline-flex", justifyContent: "center" }}>
            <RetainlyLogo size={36} />
          </Link>
          <h1>Welcome to Retainly</h1>
          <p>Sign in to your Customer Data Intelligence workspace</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <div className="input-icon-wrap">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                className="form-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: 38 }}
                required
              />
              <button
                type="button"
                className="input-icon-btn"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, fontSize: 13 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "var(--text-secondary)", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember me (7 days)
            </label>
            <Link to="/forgot-password" style={{ color: "var(--royal)", fontWeight: 600 }}>
              Forgot password?
            </Link>
          </div>

          <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%", padding: "11px 18px" }}>
            <LogIn size={16} />
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--border-light)", textAlign: "center", fontSize: 13.5, color: "var(--text-secondary)" }}>
          Don&apos;t have an account?{" "}
          <Link to="/register" style={{ color: "var(--royal)", fontWeight: 700 }}>
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
