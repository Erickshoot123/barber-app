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
      setError(fetchError?.message || "No se pudieron cargar las citas del barbero.");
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
        setError(statusError?.message || "No se pudo actualizar el estado de la cita.");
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
