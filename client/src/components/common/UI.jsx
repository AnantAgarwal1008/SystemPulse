export function StatusBadge({ status }) {
  return <span className={`status-badge ${String(status).toLowerCase()}`}><span className="status-dot" />{status}</span>;
}

export function Loading() {
  return <div className="loading">Loading...</div>;
}

export function EmptyState({ title, description, action }) {
  return <div className="empty-state"><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function ErrorState({ message }) {
  return <div className="error-state">{message}</div>;
}
