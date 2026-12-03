import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, AlertCircle, ArrowLeft, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import RetainlyLogo from "../components/RetainlyLogo";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const passwordHasLetter = /[A-Za-z]/.test(password);
  const passwordHasNumber = /[0-9]/.test(password);
  const passwordLongEnough = password.length >= 8;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!passwordLongEnough || !passwordHasLetter || !passwordHasNumber) {
      setError("Password must be at least 8 characters and include both letters and numbers.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password and confirmation do not match.");
      return;
    }
    if (!acceptTerms) {
      setError("Please accept the Terms of Service to create your account.");
      return;
    }

    setLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        organization: organization.trim(),
        password,
        confirm_password: confirmPassword,
        accept_terms: acceptTerms,
      });
      navigate("/app/overview", { replace: true });
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === "string"
          ? detail
          : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(" ")
          : "Registration failed. Please verify your inputs and backend connection."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div style={{ width: "100%", maxWidth: 460, marginBottom: 14 }}>
        <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--navy)" }}>
          <ArrowLeft size={15} /> Back to Retainly Home
        </Link>
      </div>

      <div className="auth-card" style={{ maxWidth: 460 }}>
        <div className="auth-header">
          <Link to="/" style={{ display: "inline-flex", justifyContent: "center" }}>
            <RetainlyLogo size={36} />
          </Link>
          <h1>Create Your Retainly Account</h1>
          <p>Turn customer data into actionable intelligence</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              type="text"
              className="form-input"
              placeholder="Alex Morgan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-email">Work Email</label>
            <input
              id="reg-email"
              type="email"
              className="form-input"
              placeholder="alex@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-org">Organization (Optional)</label>
            <input
              id="reg-org"
              type="text"
              className="form-input"
              placeholder="Acme Telecom"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-password">Password</label>
            <div className="input-icon-wrap">
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                className="form-input"
                placeholder="At least 8 chars, letters & numbers"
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
            <div style={{ display: "flex", gap: 12, marginTop: 6, fontSize: 11.5 }}>
              <span style={{ color: passwordLongEnough ? "var(--success)" : "var(--text-muted)" }}>
                8+ chars
              </span>
              <span style={{ color: passwordHasLetter ? "var(--success)" : "var(--text-muted)" }}>
                Letter
              </span>
              <span style={{ color: passwordHasNumber ? "var(--success)" : "var(--text-muted)" }}>
                Number
              </span>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-confirm">Confirm Password</label>
            <input
              id="reg-confirm"
              type={showPassword ? "text" : "password"}
              className="form-input"
              placeholder="Repeat password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <div style={{ marginBottom: 20, fontSize: 12.5, color: "var(--text-secondary)" }}>
            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <span>
                I accept the Retainly Terms of Service and acknowledge that uploaded datasets are isolated to my user account.
              </span>
            </label>
          </div>

          <button type="submit" className="btn-primary" disabled={loading} style={{ width: "100%", padding: "11px 18px" }}>
            <UserPlus size={16} />
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--border-light)", textAlign: "center", fontSize: 13.5, color: "var(--text-secondary)" }}>
          Already have an account?{" "}
          <Link to="/login" style={{ color: "var(--royal)", fontWeight: 700 }}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
