export default function LoadingSkeleton({ rows = 4, type = "table" }) {
  if (type === "card") {
    return (
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="skeleton"
            style={{ height: "120px", borderRadius: "var(--radius-lg)" }}
          />
        ))}
      </div>
    );
  }

  if (type === "list") {
    return (
      <div style={{ display: "grid", gap: "0.75rem" }}>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            <div className="skeleton" style={{ width: 44, height: 44, borderRadius: "50%", flexShrink: 0 }} />
            <div style={{ flex: 1, display: "grid", gap: "0.5rem" }}>
              <div className="skeleton" style={{ height: 14, width: "60%", borderRadius: 4 }} />
              <div className="skeleton" style={{ height: 12, width: "40%", borderRadius: 4 }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* default: table rows */
  return (
    <div style={{ display: "grid", gap: "0.5rem" }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr 1fr 1fr 1fr", gap: "0.75rem", padding: "0.65rem 0" }}>
          {Array.from({ length: 6 }).map((__, j) => (
            <div key={j} className="skeleton" style={{ height: 14, borderRadius: 4 }} />
          ))}
        </div>
      ))}
    </div>
  );
}
