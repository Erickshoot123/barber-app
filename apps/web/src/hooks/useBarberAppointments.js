import { useEffect, useState, useCallback } from "react";
import { getBarberAppointments, updateAppointmentStatus } from "../services/appointmentsService";

export function useBarberAppointments(barberId, appointmentDate) {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadAppointments = useCallback(async () => {
    if (!barberId || !appointmentDate) {
      setAppointments([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await getBarberAppointments(barberId, appointmentDate);
      setAppointments(data);
    } catch (fetchError) {
      setError(fetchError?.message || "Unable to load the barber's appointments.");
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [barberId, appointmentDate]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const setAppointmentStatus = useCallback(
    async (appointmentId, status) => {
      setLoading(true);
      setError("");
      try {
        await updateAppointmentStatus(appointmentId, status);
        await loadAppointments();
      } catch (statusError) {
        setError(statusError?.message || "Unable to update the appointment status.");
        throw statusError;
      } finally {
        setLoading(false);
      }
    },
    [loadAppointments]
  );

  return {
    appointments,
    loading,
    error,
    refresh: loadAppointments,
    setAppointmentStatus
  };
}
