import { useEffect, useMemo, useState } from "react";
import { useBarbershopConfig } from "../hooks/useBarbershopConfig";
import { updateBarbershopConfig } from "../services/barbershopConfigService";
import "./BarbershopConfig.css";

const WORKING_DAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 0, label: "Sunday" }
];

const initialForm = {
  name: "",
  address: "",
  phone: "",
  email: "",
  openTime: "",
  closeTime: "",
  slotDurationMinutes: 60,
  workingDays: []
};

export default function BarbershopConfig() {
  const { config, loading, error, refresh } = useBarbershopConfig();
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!config) return;

    setForm({
      name: config.name || "",
      address: config.address || "",
      phone: config.phone || "",
      email: config.email || "",
      openTime: config.open_time ? String(config.open_time).slice(0, 5) : "",
      closeTime: config.close_time ? String(config.close_time).slice(0, 5) : "",
      slotDurationMinutes: config.slot_duration_minutes ?? 60,
      workingDays: Array.isArray(config.working_days) ? config.working_days : []
    });
  }, [config]);

  const workingDaysLabel = useMemo(
    () => WORKING_DAYS.filter((day) => form.workingDays.includes(day.value)).map((day) => day.label).join(", "),
    [form.workingDays]
  );

  const updateField = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const toggleDay = (dayValue) => {
    setForm((previous) => {
      const nextDays = previous.workingDays.includes(dayValue)
        ? previous.workingDays.filter((item) => item !== dayValue)
        : [...previous.workingDays, dayValue];

      return { ...previous, workingDays: nextDays };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    if (!form.name.trim()) {
      setErrorMessage("Barbershop name is required.");
      return;
    }

    if (!form.address.trim()) {
      setErrorMessage("Address is required.");
      return;
    }

    if (!form.phone.trim()) {
      setErrorMessage("Phone is required.");
      return;
    }

    if (!form.email.trim()) {
      setErrorMessage("Contact email is required.");
      return;
    }

    if (!form.openTime || !form.closeTime) {
      setErrorMessage("You must set opening and closing times.");
      return;
    }

    if (Number(form.slotDurationMinutes) < 30 || Number(form.slotDurationMinutes) > 180) {
      setErrorMessage("Appointment duration must be between 30 and 180 minutes.");
      return;
    }

    if (form.workingDays.length === 0) {
      setErrorMessage("Select at least one working day.");
      return;
    }

    setSubmitting(true);

    try {
      await updateBarbershopConfig({
        name: form.name.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        open_time: form.openTime,
        close_time: form.closeTime,
        slot_duration_minutes: Number(form.slotDurationMinutes),
        working_days: form.workingDays
      });

      setStatusMessage("Configuration saved successfully.");
      refresh();
    } catch (saveError) {
      console.error("Error saving configuration:", saveError);
      setErrorMessage(saveError?.message || "Unable to save configuration.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="config-shell">
      <header className="config-header">
        <div>
          <p className="section-tag">Configuration</p>
          <h1>Barbershop Configuration</h1>
          <p>Update shop details, hours, and working days.</p>
        </div>
      </header>

      <form className="config-form" onSubmit={handleSubmit}>
        <div className="config-grid">
          <label>
            Barbershop name
            <input
              type="text"
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Address
            <input
              type="text"
              value={form.address}
              onChange={(event) => updateField("address", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Phone
            <input
              type="tel"
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Contact email
            <input
              type="email"
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Opening time
            <input
              type="time"
              value={form.openTime}
              onChange={(event) => updateField("openTime", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Closing time
            <input
              type="time"
              value={form.closeTime}
              onChange={(event) => updateField("closeTime", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Appointment duration (minutes)
            <input
              type="number"
              min="30"
              max="180"
              value={form.slotDurationMinutes}
              onChange={(event) => updateField("slotDurationMinutes", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
        </div>

        <div className="working-days-card">
          <p className="working-days-title">Working days</p>
          <div className="checkbox-grid">
            {WORKING_DAYS.map((day) => (
              <label key={day.value} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={form.workingDays.includes(day.value)}
                  onChange={() => toggleDay(day.value)}
                  disabled={loading || submitting}
                />
                <span>{day.label}</span>
              </label>
            ))}
          </div>
          {workingDaysLabel ? (
            <p className="field-hint">Active days: {workingDaysLabel}</p>
          ) : (
            <p className="field-hint">Select the days the barbershop will be open.</p>
          )}
        </div>

        {error || !config ? (
          <p className="form-error">{error || "Barbershop configuration not found."}</p>
        ) : null}
        {errorMessage ? <p className="form-error">{errorMessage}</p> : null}
        {statusMessage ? <p className="toast toast-success">{statusMessage}</p> : null}

        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={loading || submitting}>
            {submitting ? "Saving..." : "Save configuration"}
          </button>
          <button
            className="button button-tertiary"
            type="button"
            onClick={refresh}
            disabled={loading || submitting}
          >
            Reload configuration
          </button>
        </div>
      </form>
    </section>
  );
}
