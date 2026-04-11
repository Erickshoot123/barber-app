import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
    0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday",
    4: "Thursday", 5: "Friday", 6: "Saturday"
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
    if (start === null || end === null || duration <= 0 || start >= end) return [];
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
      setDateError("The barbershop is closed that day. Please choose another date.");
      setForm((previous) => ({ ...previous, date: "", time: "" }));
      return;
    }
    setDateError("");
    updateField("date", nextDate);
  };

  useEffect(() => {
    if (form.date && !isDateAllowed(form.date)) {
      setDateError("The barbershop is closed that day. Please choose another date.");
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
        setErrorMessage(error?.message || "Appointment service error. Please try again later.");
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
      return Boolean(
        form.customerName.trim() &&
        form.customerEmail.trim() && isEmailValid &&
        form.customerPhone.trim() && isPhoneValid
      );
    }
    if (step === 2) return Boolean(form.serviceId);
    if (step === 3) return Boolean(form.date && form.time);
    return true;
  }, [form, step, isEmailValid, isPhoneValid]);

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
        setSlotsError("The selected date is not available.");
        return;
      }
      const generatedSlots = createSlotsFromConfig(config);
      if (generatedSlots.length === 0) {
        setAvailableSlots([]);
        setSlotsError("Unable to generate the barbershop schedule.");
        return;
      }
      setSlotsLoading(true);
      setSlotsError("");
      setForm((previous) => ({ ...previous, time: "" }));
      try {
        const duration = selectedService?.durationMinutes ?? 30;
        const slots = await getAvailableSlots(form.barberId, form.date, generatedSlots, duration);
        setAvailableSlots(slots.length > 0 ? slots : []);
      } catch (error) {
        console.error("Error loading available slots:", error);
        setSlotsError("Unable to load available timeslots.");
        setAvailableSlots([]);
      } finally {
        setSlotsLoading(false);
      }
    };
    loadSlots();
  }, [form.barberId, form.date, form.serviceId, config]);

  const handleConfirmAppointment = async () => {
    if (!canContinue) return;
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
      setSuccessMessage("Done! Your booking is saved and you will receive a confirmation email shortly.");
      setStep(4);
    } catch (error) {
      console.error(error);
      setErrorMessage(error.message || "Unable to complete the booking. Please try again.");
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
        <p className="section-tag">Book Appointment</p>
        <h2 id="booking-heading">Book in 3 steps</h2>
        <p>A short flow so customers can confirm in less than a minute.</p>
      </div>

      <div className="wizard-shell">
        <ol className="wizard-steps" aria-label="Booking progress">
          <li data-active={step === 1 || undefined}>1. Customer</li>
          <li data-active={step === 2 || undefined}>2. Service</li>
          <li data-active={step === 3 || undefined}>3. Schedule</li>
          <li data-active={step === 4 || undefined}>4. Confirmed</li>
        </ol>

        {step === 1 && (
          <fieldset className="wizard-panel">
            <legend>Quick identification</legend>
            <div className="form-grid">
              <label>
                Name
                <input
                  type="text"
                  value={form.customerName}
                  placeholder="e.g. Erick"
                  onChange={(event) => updateField("customerName", event.target.value)}
                />
              </label>

              <label>
                Email
                <input
                  type="email"
                  value={form.customerEmail}
                  placeholder="e.g. name@example.com"
                  onChange={(event) => updateField("customerEmail", event.target.value)}
                />
                {!isEmailValid && form.customerEmail.trim() ? (
                  <span className="field-hint error">Please enter a valid email.</span>
                ) : null}
              </label>

              <label>
                Phone
                <input
                  type="tel"
                  value={form.customerPhone}
                  placeholder="e.g. +15551234567"
                  onChange={(event) => updateField("customerPhone", event.target.value)}
                />
                {!isPhoneValid && form.customerPhone.trim() ? (
                  <span className="field-hint error">Phone must be in E.164 format, e.g. +15551234567</span>
                ) : null}
              </label>
            </div>
            <p style={{ margin: "0.75rem 0 0", fontSize: "var(--text-xs)", color: "var(--color-text-muted)", lineHeight: "1.6" }}>
              By continuing you agree to our{" "}
              <Link to="/terms-of-service" style={{ color: "var(--color-gold)", textDecoration: "underline", textUnderlineOffset: "2px" }}>
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link to="/privacy-policy" style={{ color: "var(--color-gold)", textDecoration: "underline", textUnderlineOffset: "2px" }}>
                Privacy Policy
              </Link>.
            </p>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset className="wizard-panel">
            <legend>Select service and barber</legend>

            <p style={{ margin: "0 0 0.65rem", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-text-secondary)" }}>
              Services
            </p>
            <div className="option-grid">
              {services.map((service) => (
                <button
                  type="button"
                  key={service.id}
                  className="option-button"
                  data-selected={form.serviceId === service.id || undefined}
                  onClick={() => updateField("serviceId", service.id)}
                >
                  <span style={{ display: "block", fontWeight: 700, color: "inherit" }}>{service.name}</span>
                  <span style={{ display: "block", marginTop: "0.25rem", fontSize: "var(--text-sm)", color: "var(--color-gold)" }}>${service.price}</span>
                </button>
              ))}
            </div>

            <p style={{ margin: "1.25rem 0 0.65rem", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-text-secondary)" }}>
              Barber
            </p>
            <div className="option-grid">
              {barbers.map((barber) => (
                <button
                  type="button"
                  key={barber.id}
                  className="option-button"
                  data-selected={form.barberId === barber.id || undefined}
                  onClick={() => updateField("barberId", barber.id)}
                >
                  <span style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: "rgba(200,169,110,0.15)",
                    color: "var(--color-gold)",
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    margin: "0 auto 0.4rem",
                  }}>
                    {barber.name.slice(0, 2).toUpperCase()}
                  </span>
                  {barber.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 3 && (
          <fieldset className="wizard-panel">
            <legend>Choose date and time</legend>
            <div className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
              <label>
                Date
                <input
                  type="date"
                  value={form.date}
                  onChange={handleDateChange}
                  min={new Date().toISOString().slice(0, 10)}
                />
                {dateError ? <span className="field-hint error">{dateError}</span> : null}
              </label>
            </div>

            {config && Array.isArray(config.working_days) ? (
              <p style={{ marginTop: "0.75rem", fontSize: "var(--text-xs)", color: "var(--color-text-muted)" }}>
                Open: {config.working_days.map((day) => WORKING_DAYS_LABELS[day]).join(", ")}
              </p>
            ) : null}

            {form.date && !dateError ? (
              <>
                <p style={{ margin: "1.25rem 0 0.5rem", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-text-secondary)" }}>
                  Available times
                </p>
                {configLoading || slotsLoading ? (
                  <p style={{ fontSize: "var(--text-sm)", color: "var(--color-text-muted)" }}>Loading availability…</p>
                ) : slotsError ? (
                  <p style={{ fontSize: "var(--text-sm)", color: "var(--color-error)" }}>{slotsError}</p>
                ) : availableSlots.length === 0 ? (
                  <p style={{ fontSize: "var(--text-sm)", color: "var(--color-error)" }}>No available times for this date.</p>
                ) : (
                  <div className="slot-grid">
                    {availableSlots.map((time) => (
                      <button
                        key={time}
                        type="button"
                        className={`slot-btn${form.time === time ? " slot-selected" : ""}`}
                        onClick={() => updateField("time", time)}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : null}
          </fieldset>
        )}

        {step === 4 && (
          <section className="wizard-panel" aria-live="polite">
            <h3>Booking confirmed ✓</h3>
            <div style={{ display: "grid", gap: "0.6rem", marginBottom: "1rem" }}>
              {[
                ["Customer", form.customerName],
                ["Phone", form.customerPhone],
                ["Service", selectedService?.name || "Service"],
                ["Barber", selectedBarber?.name || "TBA"],
                ["Date & Time", `${confirmation?.appointmentDate || form.date} at ${confirmation?.appointmentTime || form.time}`],
                ["Total", `$${confirmation?.totalPrice ?? selectedService?.price ?? 0}`],
              ].map(([label, value]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "0.5rem 0", borderBottom: "1px solid var(--color-border)", fontSize: "var(--text-sm)" }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>{label}</span>
                  <strong style={{ color: "var(--color-text)" }}>{value}</strong>
                </div>
              ))}
            </div>
            {successMessage ? <p className="confirmation-note">{successMessage}</p> : null}
            <button type="button" className="reset-button" style={{ marginTop: "1rem" }} onClick={resetWizard}>
              Create another booking
            </button>
          </section>
        )}

        {errorMessage ? <p className="wizard-error">{errorMessage}</p> : null}

        <div className="wizard-actions">
          {step > 1 && step < 4 ? (
            <button type="button" onClick={() => setStep((previous) => Math.max(previous - 1, 1))}>
              ← Back
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              type="button"
              className="button-primary"
              onClick={() => setStep((previous) => Math.min(previous + 1, 4))}
              disabled={!canContinue}
            >
              Continue →
            </button>
          ) : null}

          {step === 3 ? (
            <button
              type="button"
              className="button-primary"
              onClick={handleConfirmAppointment}
              disabled={!canContinue || submitting}
            >
              {submitting ? "Saving…" : "Confirm Appointment"}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
