export default function RetainlyLogo({ size = 34, showSubtitle = false }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect width="36" height="36" rx="9" fill="#123B68" />
        <path
          d="M9 24L14.5 17.5L19 20.5L26.5 11.5"
          stroke="#FFC928"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="26.5" cy="11.5" r="2.6" fill="#3478F6" stroke="#FFFFFF" strokeWidth="1.4" />
        <circle cx="9" cy="24" r="2" fill="#FFFFFF" />
      </svg>
      <div style={{ lineHeight: 1.15 }}>
        <div
          style={{
            fontWeight: 800,
            fontSize: Math.round(size * 0.58),
            letterSpacing: "-0.4px",
            color: "var(--navy)",
          }}
        >
          Retain<span style={{ color: "var(--royal)" }}>ly</span>
        </div>
        {showSubtitle && (
          <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-muted)" }}>
            Customer Data Intelligence
          </div>
        )}
      </div>
    </div>
  );
}
