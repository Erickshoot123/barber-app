import { useEffect, useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabaseClient";

export function useBarber() {
  const { user } = useAuth();
  const [barber, setBarber] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBarber = useCallback(async () => {
    if (!user?.id) {
      setBarber(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data, error: fetchError } = await supabase
      .from("barbers")
      .select("id, name, is_available, user_id")
      .eq("user_id", user.id)
      .single();

    if (fetchError) {
      setError(fetchError.message || "No se pudo cargar el perfil de barbero.");
      setBarber(null);
    } else {
      setBarber(data ?? null);
    }

    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    loadBarber();
  }, [loadBarber]);

  return {
    barber,
    loading,
    error,
    refresh: loadBarber
  };
}
