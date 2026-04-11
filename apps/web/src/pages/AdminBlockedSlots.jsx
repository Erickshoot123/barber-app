import { useEffect, useState } from "react";
import {
  getAllBlockedSlots,
  createBlockedSlot,
  deleteBlockedSlot
} from "../services/blockedSlotsService";
import { getAllBarbers } from "../services/appointmentsService";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import EmptyState from "../components/ui/EmptyState";
import "./admin-finance.css";

const INITIAL_FORM = {
  barberId: "",       // "" = all barbers
  date: "",
  startTime: "",
  endTime: "",
  reason: ""
};

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function AdminBlockedSlots() {
  const [slots, setSlots] = useState([]);
  const [barbers, setBarbers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const [deletingId, setDeletingId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [data, barberList] = await Promise.all([getAllBlockedSlots(), getAllBarbers()]);
      setSlots(data);
      setBarbers(barberList);
    } catch (err) {
      setError(err.message || "Unable to load blocked slots.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const updateField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!form.date || !form.startTime || !form.endTime) {
      setFormError("Date, start time, and end time are required.");
      return;
    }
    if (form.endTime <= form.startTime) {
      setFormError("End time must be after start time.");
      return;
    }

    setSubmitting(true);
    try {
      await createBlockedSlot({
        barberId: form.barberId || null,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        reason: form.reason
      });
      setFormSuccess("Block created successfully.");
      setForm(INITIAL_FORM);
      await load();
    } catch (err) {
      setFormError(err.message || "Unable to create blocked slot.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deleteBlockedSlot(id);
      setSlots((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err.message || "Unable to delete block.");
    } finally {
      setDeletingId(null);
    }
  };

  const upcoming = slots.filter((s) => s.date >= todayStr());
  const past = slots.filter((s) => s.date < todayStr());

  return (
    <section className="finance-shell" aria-labelledby="blocked-title">
      {/* ── Header ── */}
      <header className="finance-header">
        <p className="finance-tag">Schedule Management</p>
        <h1 id="blocked-title">Blocked Schedules</h1>
        <p>
          Block specific time ranges to prevent customers from booking during closures,
          vacations, or maintenance periods.
        </p>
      </header>

      {/* ── Create form ── */}
      <section className="finance-panel" aria-labelledby="blocked-form-heading">
        <div className="panel-title-row">
          <h2 id="blocked-form-heading">Add new block</h2>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="hist-filter-grid" style={{ marginBottom: "1rem" }}>
            <label className="hist-filter-label">
              Date *
              <input
                type="date"
                value={form.date}
                min={todayStr()}
                onChange={(e) => updateField("date", e.target.value)}
                required
              />
            </label>

            <label className="hist-filter-label">
              Start time *
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => updateField("startTime", e.target.value)}
                required
              />
            </label>

            <label className="hist-filter-label">
              End time *
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => updateField("endTime", e.target.value)}
                required
              />
            </label>

            <label className="hist-filter-label">
              Barber
              <select
                value={form.barberId}
                onChange={(e) => updateField("barberId", e.target.value)}
              >
                <option value="">All barbers</option>
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </label>

            <label className="hist-filter-label hist-search-label">
              Reason (optional)
              <input
                type="text"
                value={form.reason}
                placeholder="e.g. Vacation, Maintenance, Holiday…"
                maxLength={120}
                onChange={(e) => updateField("reason", e.target.value)}
              />
            </label>
          </div>

          {formError ? (
            <p style={{ color: "var(--color-error)", fontSize: "var(--text-sm)", margin: "0 0 0.75rem" }}>
              {formError}
            </p>
          ) : null}
          {formSuccess ? (
            <p style={{ color: "var(--color-success)", fontSize: "var(--text-sm)", margin: "0 0 0.75rem" }}>
              {formSuccess}
            </p>
          ) : null}

          <button
            type="submit"
            className="status-action-btn status-action-confirm"
            disabled={submitting}
            style={{ height: 36, padding: "0 1.25rem", fontSize: "var(--text-sm)" }}
          >
            {submitting ? "Saving…" : "Create block"}
          </button>
        </form>
      </section>

      {/* ── Error ── */}
      {error ? (
        <div className="hist-error">
          {error}
          <button type="button" onClick={load}>Retry</button>
        </div>
      ) : null}

      {/* ── Upcoming blocks ── */}
      <section className="finance-panel history-panel" aria-labelledby="upcoming-heading">
        <div className="panel-title-row">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <h2 id="upcoming-heading">Upcoming &amp; active blocks</h2>
            {upcoming.length > 0 ? (
              <span className="hist-count-badge">{upcoming.length}</span>
            ) : null}
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} type="table" />
        ) : (
          <div className="table-wrap">
            <table className="finance-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time range</th>
                  <th>Barber</th>
                  <th>Reason</th>
                  <th style={{ width: 80 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: 0 }}>
                      <EmptyState
                        icon="🗓️"
                        title="No upcoming blocks"
                        description="Use the form above to block schedules for vacations, holidays, or maintenance."
                      />
                    </td>
                  </tr>
                ) : (
                  upcoming.map((slot) => (
                    <tr key={slot.id}>
                      <td style={{ whiteSpace: "nowrap", color: "var(--color-text)", fontWeight: 700 }}>
                        {slot.date}
                      </td>
                      <td style={{ whiteSpace: "nowrap", color: "var(--color-text)" }}>
                        {slot.startTime} – {slot.endTime}
                      </td>
                      <td>
                        {slot.barberName ?? (
                          <span style={{ color: "var(--color-gold)", fontWeight: 600 }}>All barbers</span>
                        )}
                      </td>
                      <td style={{ color: "var(--color-text-secondary)" }}>
                        {slot.reason || <span style={{ color: "var(--color-text-muted)" }}>—</span>}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="status-action-btn status-action-cancel"
                          onClick={() => handleDelete(slot.id)}
                          disabled={deletingId === slot.id}
                        >
                          {deletingId === slot.id ? "…" : "Delete"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Past blocks (collapsed) ── */}
      {past.length > 0 ? (
        <details className="finance-panel">
          <summary
            style={{
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.75rem",
              fontSize: "var(--text-sm)",
              fontWeight: 700,
              color: "var(--color-text-secondary)",
              listStyle: "none",
              padding: "0.25rem 0"
            }}
          >
            Past blocks
            <span className="hist-count-badge">{past.length}</span>
          </summary>
          <div className="table-wrap" style={{ marginTop: "1rem" }}>
            <table className="finance-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time range</th>
                  <th>Barber</th>
                  <th>Reason</th>
                  <th style={{ width: 80 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {past.map((slot) => (
                  <tr key={slot.id} style={{ opacity: 0.6 }}>
                    <td style={{ whiteSpace: "nowrap", color: "var(--color-text)" }}>{slot.date}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{slot.startTime} – {slot.endTime}</td>
                    <td>{slot.barberName ?? <span style={{ color: "var(--color-gold)" }}>All barbers</span>}</td>
                    <td>{slot.reason || "—"}</td>
                    <td>
                      <button
                        type="button"
                        className="status-action-btn status-action-cancel"
                        onClick={() => handleDelete(slot.id)}
                        disabled={deletingId === slot.id}
                      >
                        {deletingId === slot.id ? "…" : "Delete"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </section>
  );
}
