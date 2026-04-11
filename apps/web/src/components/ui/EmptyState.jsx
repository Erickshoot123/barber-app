export default function EmptyState({ icon = "📋", title = "Nothing here yet", description = "", action = null }) {
  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "3rem 1.5rem",
      textAlign: "center",
      gap: "0.75rem",
    }}>
      <div style={{
        fontSize: "2.5rem",
        lineHeight: 1,
        opacity: 0.5,
        marginBottom: "0.25rem",
      }}>
        {icon}
      </div>
      <p style={{
        margin: 0,
        fontSize: "var(--text-base)",
        fontWeight: 700,
        color: "var(--color-text-secondary)",
      }}>
        {title}
      </p>
      {description ? (
        <p style={{
          margin: 0,
          fontSize: "var(--text-sm)",
          color: "var(--color-text-muted)",
          maxWidth: "32ch",
        }}>
          {description}
        </p>
      ) : null}
      {action ? (
        <div style={{ marginTop: "0.5rem" }}>
          {action}
        </div>
      ) : null}
    </div>
  );
}
