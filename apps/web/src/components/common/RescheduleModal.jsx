import { useEffect, useState } from "react";
import {
  getAppointmentDetails,
  getAvailableSlots,
  rescheduleAppointment
} from "../../services/appointmentsService";
import { useBarbershopConfig } from "../../hooks/useBarbershopConfig";
import "./RescheduleModal.css";

const formatTimeValue = (timeValue) => {
  if (!timeValue) return null;
  const parts = String(timeValue).split(":").map(Number);
  if (parts.length < 2 || parts.some((v) => Number.isNaN(v))) return null;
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

export default function RescheduleModal({ appointmentId, onConfirm, onClose }) {
  const [details, setDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [detailsError, setDetailsError] = useState("");

  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const { config } = useBarbershopConfig();

  // Close on Escape
  useEffect(() => {
    const handler = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Load appointment details
  useEffect(() => {
    if (!appointmentId) return;
    setLoadingDetails(true);
    setDetailsError("");
    getAppointmentDetails(appointmentId)
      .then((data) => {
        if (!data) {
          setDetailsError("Appointment not found.");
          return;
        }
        setDetails(data);
      })
      .catch((err) => setDetailsError(err.message || "Unable to load appointment details."))
      .finally(() => setLoadingDetails(false));
  }, [appointmentId]);

  // Load available slots when date changes
  useEffect(() => {
    if (!details || !newDate || !config) {
      setAvailableSlots([]);
      setSlotsError("");
      return;
    }

    const generatedSlots = createSlotsFromConfig(config);
    if (generatedSlots.length === 0) {
      setAvailableSlots([]);
      setSlotsError("Unable to generate schedule from barbershop config.");
      return;
    }

    setSlotsLoading(true);
    setSlotsError("");
    setNewTime("");

    getAvailableSlots(
      details.barber_id,
      newDate,
      generatedSlots,
      details.durationMinutes,
      appointmentId
    )
      .then((slots) => setAvailableSlots(slots))
      .catch((err) => {
        setSlotsError(err.message || "Unable to load available slots.");
        setAvailableSlots([]);
      })
      .finally(() => setSlotsLoading(false));
  }, [details, newDate, config, appointmentId]);

  const handleConfirm = async () => {
    if (!newDate || !newTime || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await rescheduleAppointment(appointmentId, newDate, newTime);
      onConfirm();
    } catch (err) {
      setSaveError(err.message || "Unable to reschedule the appointment.");
    } finally {
      setSaving(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const canConfirm = Boolean(newDate && newTime && !saving);

  return (
    <div className="reschedule-overlay" role="dialog" aria-modal="true" aria-labelledby="reschedule-title">
      <div className="reschedule-panel">
        <div className="reschedule-header">
          <div>
            <h2 id="reschedule-title" className="reschedule-title">Reschedule Appointment</h2>
            {!loadingDetails && details ? (
              <p className="reschedule-subtitle">
                {details.customer_name} · {details.serviceName}
              </p>
            ) : null}
          </div>
          <button type="button" className="reschedule-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {loadingDetails ? (
          <p className="reschedule-hint">Loading appointment details…</p>
        ) : detailsError ? (
          <p className="reschedule-error">{detailsError}</p>
        ) : details ? (
          <>
            <div className="reschedule-current">
              <p className="reschedule-current-label">Current schedule</p>
              <p className="reschedule-current-value">
                {details.appointment_date} at {String(details.appointmentTime ?? "").slice(0, 5)}
              </p>
            </div>

            <div className="reschedule-form">
              <div className="reschedule-field">
                <label htmlFor="reschedule-date">New date</label>
                <input
                  id="reschedule-date"
                  type="date"
                  value={newDate}
                  min={today}
                  onChange={(e) => setNewDate(e.target.value)}
                />
              </div>

              {newDate ? (
                <div className="reschedule-field">
                  <label>Available times</label>
                  {slotsLoading ? (
                    <p className="reschedule-hint">Loading availability…</p>
                  ) : slotsError ? (
                    <p className="reschedule-hint error">{slotsError}</p>
                  ) : availableSlots.length === 0 ? (
                    <p className="reschedule-hint error">No available times for this date.</p>
                  ) : (
                    <div className="reschedule-slot-grid">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          className={`reschedule-slot-btn${newTime === slot ? " selected" : ""}`}
                          onClick={() => setNewTime(slot)}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {saveError ? <p className="reschedule-error">{saveError}</p> : null}

            <div className="reschedule-actions">
              <button type="button" className="reschedule-btn-cancel" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="reschedule-btn-confirm"
                onClick={handleConfirm}
                disabled={!canConfirm}
              >
                {saving ? "Saving…" : "Confirm Reschedule"}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
