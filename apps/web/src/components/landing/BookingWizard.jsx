import { useEffect, useMemo, useState } from "react";
import {
  createGuestAppointment,
  getBarbersCatalog,
  getServicesCatalog,
  getAvailableSlots
} from "../../services/appointmentsService";
import { useBarbershopConfig } from "../../hooks/useBarbershopConfig";
import ServiceError from "../common/ServiceError";
import "./landing-page.css";

const INITIAL_FORM = {
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  serviceId: "",
  barberId: "",
  date: "",
  time: ""
};

const E164_PHONE_REGEX = /^\+[1-9]\d{1,14}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function BookingWizard() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(INITIAL_FORM);
  const [successMessage, setSuccessMessage] = useState("");
  const [services, setServices] = useState([]);
  const [barbers, setBarbers] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const [dateError, setDateError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [hasServiceError, setHasServiceError] = useState(false);
  const [retryTrigger, setRetryTrigger] = useState(0);

  const { config, loading: configLoading, error: configError } = useBarbershopConfig();

  const WORKING_DAYS_LABELS = {
    0: "Domingo",
    1: "Lunes",
    2: "Martes",
    3: "Miércoles",
    4: "Jueves",
    5: "Viernes",
    6: "Sábado"
  };

  const formatTimeValue = (timeValue) => {
    if (!timeValue) return null;
    const parts = String(timeValue).split(":").map(Number);
    if (parts.length < 2 || parts.some((value) => Number.isNaN(value))) return null;
    return parts[0] * 60 + parts[1];
  };

  const formatMinutesToTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  };

  const createSlotsFromConfig = (configData) => {
    const start = formatTimeValue(configData.open_time);
    const end = formatTimeValue(configData.close_time);
    const duration = Number(configData.slot_duration_minutes ?? 60);

    if (start === null || end === null || duration <= 0 || start >= end) {
      return [];
    }

    const slots = [];
    for (let current = start; current + duration <= end; current += duration) {
      slots.push(formatMinutesToTime(current));
    }

    return slots;
  };

  const isDateAllowed = (dateValue) => {
    if (!config || !config.working_days || !dateValue) return true;
    const day = new Date(dateValue).getDay();
    return Array.isArray(config.working_days) && config.working_days.includes(day);
  };

  const handleDateChange = (event) => {
    const nextDate = event.target.value;
    if (nextDate && !isDateAllowed(nextDate)) {
      setDateError("La barbería no trabaja ese día. Elige otra fecha.");
      setForm((previous) => ({ ...previous, date: "", time: "" }));
      return;
    }

    setDateError("");
    updateField("date", nextDate);
  };

  useEffect(() => {
    if (form.date && !isDateAllowed(form.date)) {
      setDateError("La barbería no trabaja ese día. Elige otra fecha.");
      setForm((previous) => ({ ...previous, date: "", time: "" }));
    }
  }, [config, form.date]);

  useEffect(() => {
    const loadCatalogs = async () => {
      try {
        const [servicesCatalog, barbersCatalog] = await Promise.all([
          getServicesCatalog(),
          getBarbersCatalog()
        ]);

        setServices(servicesCatalog);
        setBarbers(barbersCatalog);
        setHasServiceError(false);
      } catch (error) {
        console.error("BookingWizard load error:", error);
        setHasServiceError(true);
        setErrorMessage(error?.message || "Error en servicio de citas.");
        setServices([]);
        setBarbers([]);
      }
    };

    loadCatalogs();
  }, [retryTrigger]);

  const isPhoneValid = useMemo(() => E164_PHONE_REGEX.test(form.customerPhone.trim()), [form.customerPhone]);
  const isEmailValid = useMemo(() => EMAIL_REGEX.test(form.customerEmail.trim()), [form.customerEmail]);

  const canContinue = useMemo(() => {
    if (step === 1) {
      return Boolean(form.customerName.trim() && form.customerEmail.trim() && isEmailValid && form.customerPhone.trim() && isPhoneValid);
    }

    if (step === 2) {
      return Boolean(form.serviceId);
    }

    if (step === 3) {
      return Boolean(form.date && form.time);
    }

    return true;
  }, [form, step]);

  const updateField = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const resetWizard = () => {
    setForm(INITIAL_FORM);
    setStep(1);
    setErrorMessage("");
    setConfirmation(null);
    setSuccessMessage("");
  };

  const selectedService = useMemo(
    () => services.find((service) => service.id === form.serviceId),
    [form.serviceId, services]
  );

  const selectedBarber = useMemo(
    () => barbers.find((barber) => barber.id === form.barberId),
    [barbers, form.barberId]
  );

  useEffect(() => {
    const loadSlots = async () => {
      if (!form.barberId || !form.date || !config) {
        setAvailableSlots([]);
        setSlotsError("");
        return;
      }

      if (!isDateAllowed(form.date)) {
        setAvailableSlots([]);
        setSlotsError("La fecha seleccionada no está disponible.");
        return;
      }

      const generatedSlots = createSlotsFromConfig(config);
      if (generatedSlots.length === 0) {
        setAvailableSlots([]);
        setSlotsError("No se pudo generar el horario de la barbería.");
        return;
      }

      setSlotsLoading(true);
      setSlotsError("");
      setForm((previous) => ({ ...previous, time: "" }));

      try {
        const slots = await getAvailableSlots(form.barberId, form.date, generatedSlots);
        setAvailableSlots(slots.length > 0 ? slots : []);
      } catch (error) {
        console.error("Error cargando horarios disponibles:", error);
        setSlotsError("No se pudieron cargar los horarios disponibles.");
        setAvailableSlots([]);
      } finally {
        setSlotsLoading(false);
      }
    };

    loadSlots();
  }, [form.barberId, form.date, config]);

  const handleConfirmAppointment = async () => {
    if (!canContinue) {
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    try {
      const createdAppointment = await createGuestAppointment({
        customerName: form.customerName,
        customerEmail: form.customerEmail,
        phone: form.customerPhone,
        serviceId: form.serviceId,
        barberId: form.barberId,
        date: form.date,
        time: form.time,
        price: selectedService?.price ?? 0
      });

      setConfirmation(createdAppointment);
      setSuccessMessage("¡Listo! Se ha guardado la reserva y recibirás un correo de confirmación en breve.");
      setStep(4);
    } catch (error) {
      console.error(error);
      setErrorMessage(error.message || "No se pudo registrar la cita.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setHasServiceError(false);
    setErrorMessage("");
    setRetryTrigger((prev) => prev + 1);
  };

  if (hasServiceError) {
    return <ServiceError onRetry={handleRetry} />;
  }

  return (
    <section className="landing-section" id="booking-section" aria-labelledby="booking-heading">
      <div className="section-header">
        <p className="section-tag">Agendar Cita</p>
        <h2 id="booking-heading">Reserva en 3 pasos</h2>
        <p>Un flujo corto para que el cliente confirme en menos de un minuto.</p>
      </div>

      <div className="wizard-shell">
        <ol className="wizard-steps" aria-label="Progreso de reserva">
          <li data-active={step === 1 || undefined}>1. Cliente</li>
          <li data-active={step === 2 || undefined}>2. Servicio</li>
          <li data-active={step === 3 || undefined}>3. Agenda</li>
          <li data-active={step === 4 || undefined}>4. Confirmacion</li>
        </ol>

        {step === 1 && (
          <fieldset className="wizard-panel">
            <legend>Identificacion rapida</legend>
            <div className="form-grid">
              <label>
                Nombre
                <input
                  type="text"
                  value={form.customerName}
                  placeholder="Ej. Erick"
                  onChange={(event) => updateField("customerName", event.target.value)}
                />
              </label>

              <label>
                Correo electrónico
                <input
                  type="email"
                  value={form.customerEmail}
                  placeholder="Ej. correo@dominio.com"
                  onChange={(event) => updateField("customerEmail", event.target.value)}
                />
                {!isEmailValid && form.customerEmail.trim() ? (
                  <span className="field-hint error">Ingresa un correo válido.</span>
                ) : null}
              </label>

              <label>
                Telefono
                <input
                  type="tel"
                  value={form.customerPhone}
                  placeholder="Ej. +5215512345678"
                  onChange={(event) => updateField("customerPhone", event.target.value)}
                />
                {!isPhoneValid && form.customerPhone.trim() ? (
                  <span className="field-hint error">El teléfono debe estar en formato E.164, ej. +5215512345678</span>
                ) : null}
              </label>
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset className="wizard-panel">
            <legend>Selecciona servicio y barbero</legend>
            <div className="option-grid">
              {services.map((service) => (
                <button
                  type="button"
                  key={service.id}
                  className="option-button"
                  data-selected={form.serviceId === service.id || undefined}
                  onClick={() => updateField("serviceId", service.id)}
                >
                  {service.name} - ${service.price}
                </button>
              ))}
            </div>

            <div className="option-grid" style={{ marginTop: "0.75rem" }}>
              {barbers.map((barber) => (
                <button
                  type="button"
                  key={barber.id}
                  className="option-button"
                  data-selected={form.barberId === barber.id || undefined}
                  onClick={() => updateField("barberId", barber.id)}
                >
                  {barber.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 3 && (
          <fieldset className="wizard-panel">
            <legend>Define fecha y hora</legend>
            <div className="form-grid">
              <label>
                Fecha
                <input
                  type="date"
                  value={form.date}
                  onChange={handleDateChange}
                  min={new Date().toISOString().slice(0, 10)}
                />
                {dateError ? <span className="field-hint error">{dateError}</span> : null}
              </label>

              <label>
                Horario disponible
                <select
                  value={form.time}
                  onChange={(event) => updateField("time", event.target.value)}
                  disabled={slotsLoading || availableSlots.length === 0 || !!dateError || configLoading}
                >
                  <option value="">Selecciona una hora</option>
                  {availableSlots.map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {configLoading ? (
              <p style={{ marginTop: "1rem", color: "#666" }}>Cargando configuración de la barbería...</p>
            ) : slotsLoading ? (
              <p style={{ marginTop: "1rem", color: "#666" }}>Cargando disponibilidad...</p>
            ) : availableSlots.length === 0 ? (
              <p style={{ marginTop: "1rem", color: "#c0392b" }}>No hay horarios disponibles para esta fecha.</p>
            ) : null}
            {slotsError ? <p style={{ marginTop: "1rem", color: "#c0392b" }}>{slotsError}</p> : null}
            {config && Array.isArray(config.working_days) ? (
              <p style={{ marginTop: "1rem", color: "#999" }}>
                Días de atención: {config.working_days.map((day) => WORKING_DAYS_LABELS[day]).join(", ")}.
              </p>
            ) : null}
          </fieldset>
        )}

        {step === 4 && (
          <section className="wizard-panel" aria-live="polite">
            <h3>Reserva confirmada</h3>
            <p>
              <strong>Cliente:</strong> {form.customerName}
            </p>
            <p>
              <strong>Telefono:</strong> {form.customerPhone}
            </p>
            <p>
              <strong>Servicio:</strong> {selectedService?.name || "Servicio"}
            </p>
            <p>
              <strong>Barbero:</strong> {selectedBarber?.name || "Por asignar"}
            </p>
            <p>
              <strong>Fecha:</strong> {confirmation?.appointmentDate || form.date} a las{" "}
              {confirmation?.appointmentTime || form.time}
            </p>
            <p>
              <strong>Total:</strong> ${confirmation?.totalPrice ?? selectedService?.price ?? 0}
            </p>
            {successMessage ? <p className="confirmation-note">{successMessage}</p> : null}
            <button type="button" className="reset-button" onClick={resetWizard}>
              Crear otra reserva
            </button>
          </section>
        )}

        {errorMessage ? <p className="wizard-error">{errorMessage}</p> : null}

        <div className="wizard-actions">
          <button type="button" onClick={() => setStep((previous) => Math.max(previous - 1, 1))}>
            Volver
          </button>
          {step < 3 ? (
            <button
              type="button"
              className="button-primary"
              onClick={() => setStep((previous) => Math.min(previous + 1, 4))}
              disabled={!canContinue}
            >
              Continuar
            </button>
          ) : null}
          {step === 3 ? (
            <button
              type="button"
              className="button-primary"
              onClick={handleConfirmAppointment}
              disabled={!canContinue || submitting}
            >
              {submitting ? "Guardando..." : "Confirmar cita"}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
