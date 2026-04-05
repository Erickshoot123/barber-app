import { useEffect, useMemo, useState } from "react";
import { useBarbershopConfig } from "../hooks/useBarbershopConfig";
import { updateBarbershopConfig } from "../services/barbershopConfigService";
import "./BarbershopConfig.css";

const WORKING_DAYS = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" }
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
      setErrorMessage("El nombre de la barbería es obligatorio.");
      return;
    }

    if (!form.address.trim()) {
      setErrorMessage("La dirección es obligatoria.");
      return;
    }

    if (!form.phone.trim()) {
      setErrorMessage("El teléfono es obligatorio.");
      return;
    }

    if (!form.email.trim()) {
      setErrorMessage("El email de contacto es obligatorio.");
      return;
    }

    if (!form.openTime || !form.closeTime) {
      setErrorMessage("Debes definir horario de apertura y cierre.");
      return;
    }

    if (Number(form.slotDurationMinutes) < 30 || Number(form.slotDurationMinutes) > 180) {
      setErrorMessage("La duración de la cita debe ser entre 30 y 180 minutos.");
      return;
    }

    if (form.workingDays.length === 0) {
      setErrorMessage("Selecciona al menos un día laboral.");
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

      setStatusMessage("Configuración guardada correctamente.");
      refresh();
    } catch (saveError) {
      console.error("Error guardando configuración:", saveError);
      setErrorMessage(saveError?.message || "No se pudo guardar la configuración.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="config-shell">
      <header className="config-header">
        <div>
          <p className="section-tag">Configuración</p>
          <h1>Configuración de la Barbería</h1>
          <p>Actualiza los datos, horarios y días de atención.</p>
        </div>
      </header>

      <form className="config-form" onSubmit={handleSubmit}>
        <div className="config-grid">
          <label>
            Nombre de la barbería
            <input
              type="text"
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Dirección
            <input
              type="text"
              value={form.address}
              onChange={(event) => updateField("address", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Teléfono
            <input
              type="tel"
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Email de contacto
            <input
              type="email"
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Hora de apertura
            <input
              type="time"
              value={form.openTime}
              onChange={(event) => updateField("openTime", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Hora de cierre
            <input
              type="time"
              value={form.closeTime}
              onChange={(event) => updateField("closeTime", event.target.value)}
              disabled={loading || submitting}
            />
          </label>
          <label>
            Duración de cada cita (minutos)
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
          <p className="working-days-title">Días laborales</p>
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
            <p className="field-hint">Días activos: {workingDaysLabel}</p>
          ) : (
            <p className="field-hint">Selecciona los días en los que la barbería estará abierta.</p>
          )}
        </div>

        {error || !config ? (
          <p className="form-error">{error || "No se encontró configuración de barbería."}</p>
        ) : null}
        {errorMessage ? <p className="form-error">{errorMessage}</p> : null}
        {statusMessage ? <p className="toast toast-success">{statusMessage}</p> : null}

        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={loading || submitting}>
            {submitting ? "Guardando..." : "Guardar configuración"}
          </button>
          <button
            className="button button-tertiary"
            type="button"
            onClick={refresh}
            disabled={loading || submitting}
          >
            Recargar configuración
          </button>
        </div>
      </form>
    </section>
  );
}
