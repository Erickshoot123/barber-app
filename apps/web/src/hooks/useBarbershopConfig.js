import { useCallback, useEffect, useState } from "react";
import { getBarbershopConfig } from "../services/barbershopConfigService";

export function useBarbershopConfig() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getBarbershopConfig();
      setConfig(data);
    } catch (fetchError) {
      setError(fetchError?.message || "Unable to load barbershop configuration.");
      setConfig(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    config,
    loading,
    error,
    refresh
  };
}
