import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getBarberAppointments,
  updateAppointmentStatus,
  completeAppointmentWithProductSales,
  getGuestCustomerHistory
} from "../../services/appointmentsService";
import { getProductsForSale } from "../../services/productService";
import { supabase } from "../../services/supabaseClient";

const STATUS_LABELS = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  in_chair: "En silla",
  completed: "Completada",
  no_show: "No show",
  cancelled: "Cancelada"
};

const ACTION_LABELS = {
  pending: "Confirmar",
  confirmed: "Iniciar corte",
  in_chair: "Finalizar",
  no_show: "Marcar no-show"
};

const PAYMENT_METHODS = ["Efectivo", "Terminal", "Otro"];

export default function BarberCalendarView({ barberId }) {
  const navigate = useNavigate();
  const [appointmentDate, setAppointmentDate] = useState(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
  const [appointments, setAppointments] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modalState, setModalState] = useState({ open: false, appointment: null });
  const [selectedItems, setSelectedItems] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [actionMessage, setActionMessage] = useState("");
  const [historyModal, setHistoryModal] = useState({ open: false, appointment: null, history: null, loading: false });
  const [notificationPermission, setNotificationPermission] = useState("default");
  const [pushMessage, setPushMessage] = useState("");

  const loadData = async () => {
    if (!barberId) return;
    setLoading(true);
    setError("");
    try {
      const [appointmentsData, productList] = await Promise.all([
        getBarberAppointments(barberId, appointmentDate),
        getProductsForSale()
      ]);
      setAppointments(appointmentsData);
      setProducts(productList);
    } catch (fetchError) {
      setError(fetchError.message || "No se pudieron cargar las citas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [barberId, appointmentDate]);

  useEffect(() => {
    setNotificationPermission(typeof Notification !== "undefined" ? Notification.permission : "default");
  }, []);

  useEffect(() => {
    if (!barberId || typeof supabase === "undefined") return;

    const channel = supabase
      .channel(`barber-appointments-${barberId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "appointments" },
        (payload) => {
          const appointment = payload?.new;
          if (!appointment || appointment.barber_id !== barberId) return;
          const message = `Nueva cita para ${appointment.appointment_time} con ${appointment.customer_name || "cliente"}.`;
          setPushMessage(message);

          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("Nueva cita asignada", {
              body: message,
              icon: "/favicon.ico"
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [barberId]);

  const availableItems = useMemo(
    () => products.filter((product) => product.stock > 0),
    [products]
  );

  const openCompleteModal = (appointment) => {
    setModalState({ open: true, appointment });
    setSelectedItems([]);
    setPaymentMethod(PAYMENT_METHODS[0]);
    setActionMessage("");
  };

  const closeModal = () => {
    setModalState({ open: false, appointment: null });
    setSelectedItems([]);
    setActionMessage("");
  };

  const handleQuantityChange = (productId, quantity) => {
    const qty = Number(quantity);
    setSelectedItems((current) => {
      const next = current.filter((item) => item.product_id !== productId);
      if (qty > 0) {
        next.push({ product_id: productId, quantity: qty, payment_method: paymentMethod });
      }
      return next;
    });
  };

  const handleStatusChange = async (appointment) => {
    if (!appointment) return;

    const nextStatus =
      appointment.status === "pending"
        ? "confirmed"
        : appointment.status === "confirmed"
        ? "in_chair"
        : null;

    if (appointment.status === "in_chair") {
      openCompleteModal(appointment);
      return;
    }

    if (!nextStatus) {
      return;
    }

    try {
      setLoading(true);
      await updateAppointmentStatus(appointment.id, nextStatus);
      setActionMessage(`Cita ${STATUS_LABELS[appointment.status]} actualizada a ${STATUS_LABELS[nextStatus]}.`);
      await loadData();
    } catch (statusError) {
      setError(statusError.message || "No se pudo actualizar el estado.");
    } finally {
      setLoading(false);
    }
  };

  const handleNoShow = async (appointment) => {
    try {
      setLoading(true);
      await updateAppointmentStatus(appointment.id, "no_show");
      setActionMessage("Se registró No Show y se actualizó la agenda.");
      await loadData();
    } catch (statusError) {
      setError(statusError.message || "No se pudo marcar no-show.");
    } finally {
      setLoading(false);
    }
  };

  const handleShowHistory = async (appointment) => {
    if (!appointment?.customer_phone) {
      setError("No hay información de contacto para este cliente.");
      return;
    }

    setHistoryModal({ open: true, appointment, history: null, loading: true });
    try {
      const history = await getGuestCustomerHistory(appointment.customer_phone, appointment.id);
      setHistoryModal({ open: true, appointment, history, loading: false });
    } catch (historyError) {
      setHistoryModal({ open: true, appointment, history: null, loading: false });
      setError(historyError.message || "No se pudo cargar el historial del cliente.");
    }
  };

  const closeHistoryModal = () => {
    setHistoryModal({ open: false, appointment: null, history: null, loading: false });
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === "undefined") {
      setError("Este navegador no soporta notificaciones.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === "granted") {
        setActionMessage("Notificaciones habilitadas. Te avisaremos cuando llegue una nueva cita.");
      } else {
        setActionMessage("No se habilitaron las notificaciones.");
      }
    } catch (notifyError) {
      setError("No se pudo solicitar permiso de notificaciones.");
    }
  };

  const handleCompleteWithProducts = async () => {
    if (!modalState.appointment) return;

    try {
      setLoading(true);
      await completeAppointmentWithProductSales(modalState.appointment.id, selectedItems);
      setActionMessage("Cita finalizada y ventas de producto registradas.");
      closeModal();
      await loadData();
      navigate("/barber/sales", {
        replace: true,
        state: {
          appointmentId: modalState.appointment.id,
          paymentMethod
        }
      });
    } catch (completeError) {
      setError(completeError.message || "No se pudo completar la cita.");
    } finally {
      setLoading(false);
    }
  };

  if (!barberId) {
    return <p>Selecciona un barbero para ver su calendario.</p>;
  }

  return (
    <section style={{ padding: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
        <div>
          <h2>Agenda diaria del barbero</h2>
          <p>Fecha: {appointmentDate}</p>
        </div>
        <input
          type="date"
          value={appointmentDate}
          onChange={(event) => setAppointmentDate(event.target.value)}
          style={{ padding: "0.5rem", borderRadius: "0.5rem", border: "1px solid #ccc" }}
        />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap", marginTop: "1rem" }}>
        <span style={{ color: "#444" }}>
          Notificaciones: {notificationPermission === "granted" ? "habilitadas" : notificationPermission === "denied" ? "bloqueadas" : "pendientes"}
        </span>
        {notificationPermission !== "granted" ? (
          <button
            style={{ padding: "0.55rem 1rem", borderRadius: "0.75rem", border: "none", background: "#2d98da", color: "white", cursor: "pointer" }}
            onClick={requestNotificationPermission}
          >
            Solicitar notificaciones
          </button>
        ) : null}
        {pushMessage ? (
          <span style={{ background: "#f4f4f4", borderRadius: "0.75rem", padding: "0.65rem 0.85rem", color: "#333" }}>
            {pushMessage}
          </span>
        ) : null}
      </div>

      {actionMessage ? (
        <div style={{ margin: "1rem 0", padding: "0.85rem", background: "#e8f8f5", borderRadius: "0.75rem", color: "#0a6b54" }}>
          {actionMessage}
        </div>
      ) : null}

      {error ? (
        <div style={{ margin: "1rem 0", padding: "0.85rem", background: "#ffe8e8", borderRadius: "0.75rem", color: "#8b0000" }}>
          {error}
        </div>
      ) : null}

      {loading ? (
        <p>Cargando citas...</p>
      ) : appointments.length === 0 ? (
        <p>No hay citas para esta fecha.</p>
      ) : (
        <div style={{ display: "grid", gap: "1rem" }}>
          {appointments.map((appointment) => (
            <article
              key={appointment.id}
              style={{
                border: "1px solid #ddd",
                borderRadius: "1rem",
                padding: "1rem",
                background: "#fff",
                boxShadow: "0 0 12px rgba(0,0,0,0.04)"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "flex-start", flexWrap: "wrap" }}>
                <div>
                  <p style={{ margin: 0, fontWeight: 700 }}>{appointment.appointmentTime}</p>
                  <p style={{ margin: "0.25rem 0" }}>{appointment.customer_name || "Cliente"}</p>
                  <p style={{ margin: "0.25rem 0", color: "#555" }}>{appointment.customer_phone}</p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p style={{ margin: 0, color: "#444" }}>{appointment.serviceName}</p>
                  <p style={{ margin: "0.25rem 0", fontWeight: 700 }}>{appointment.total_price ? `$${Number(appointment.total_price).toFixed(2)}` : "-"}</p>
                  <span style={{ display: "inline-flex", padding: "0.25rem 0.65rem", borderRadius: "999px", background: "#f4f4f4", color: "#333", fontSize: "0.85rem" }}>
                    {STATUS_LABELS[appointment.status] ?? appointment.status}
                  </span>
                </div>
              </div>

              <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {appointment.status !== "completed" && appointment.status !== "no_show" ? (
                  <button
                    style={{ padding: "0.65rem 1rem", borderRadius: "0.75rem", border: "none", background: "#30336b", color: "white", cursor: "pointer" }}
                    onClick={() => handleStatusChange(appointment)}
                  >
                    {ACTION_LABELS[appointment.status] ?? "Actualizar"}
                  </button>
                ) : null}

                {appointment.status === "pending" || appointment.status === "confirmed" ? (
                  <button
                    style={{ padding: "0.65rem 1rem", borderRadius: "0.75rem", border: "1px solid #ccc", background: "white", color: "#333", cursor: "pointer" }}
                    onClick={() => handleNoShow(appointment)}
                  >
                    Marcar no-show
                  </button>
                ) : null}

                {appointment.customer_phone ? (
                  <button
                    style={{ padding: "0.65rem 1rem", borderRadius: "0.75rem", border: "1px solid #8e44ad", background: "white", color: "#8e44ad", cursor: "pointer" }}
                    onClick={() => handleShowHistory(appointment)}
                  >
                    Ver historial del cliente
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {modalState.open ? (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 1000 }}>
          <div style={{ width: "min(640px,100%)", background: "white", borderRadius: "1rem", padding: "1.5rem" }}>
            <h3>Finalizar cita</h3>
            <p>Cliente: {modalState.appointment.customer_name}</p>
            <p>Servicio: {modalState.appointment.serviceName}</p>
            <div style={{ margin: "1rem 0" }}>
              <label style={{ display: "block", marginBottom: "0.75rem" }}>
                Método de pago
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  style={{ width: "100%", padding: "0.65rem", borderRadius: "0.5rem", border: "1px solid #ccc" }}
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ marginBottom: "1rem" }}>
                <p style={{ margin: "0 0 0.75rem" }}>Productos consumidos</p>
                {availableItems.length === 0 ? (
                  <p style={{ margin: 0 }}>No hay productos disponibles para vender.</p>
                ) : (
                  availableItems.map((product) => {
                    const selected = selectedItems.find((item) => item.product_id === product.id);
                    return (
                      <div key={product.id} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.75rem", alignItems: "center", marginBottom: "0.75rem" }}>
                        <div>
                          <p style={{ margin: "0 0 0.25rem" }}>{product.name}</p>
                          <small style={{ color: "#555" }}>${Number(product.price).toFixed(2)} • Stock {product.stock}</small>
                        </div>
                        <input
                          type="number"
                          min="0"
                          max={product.stock}
                          value={selected?.quantity ?? 0}
                          onChange={(event) => handleQuantityChange(product.id, event.target.value)}
                          style={{ width: "5rem", padding: "0.45rem", borderRadius: "0.5rem", border: "1px solid #ccc" }}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
              <button
                style={{ padding: "0.75rem 1rem", borderRadius: "0.75rem", border: "1px solid #ccc", background: "white", cursor: "pointer" }}
                onClick={closeModal}
              >
                Cancelar
              </button>
              <button
                style={{ padding: "0.75rem 1rem", borderRadius: "0.75rem", border: "none", background: "#0097e6", color: "white", cursor: "pointer" }}
                onClick={handleCompleteWithProducts}
              >
                Finalizar cita
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {historyModal.open ? (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 1100 }}>
          <div style={{ width: "min(760px,100%)", background: "white", borderRadius: "1rem", padding: "1.5rem", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
              <div>
                <h3>Historial de cliente</h3>
                <p style={{ margin: 0 }}>
                  {historyModal.appointment?.customer_name || "Cliente"} • {historyModal.appointment?.customer_phone}
                </p>
              </div>
              <button
                style={{ border: "none", background: "transparent", fontSize: "1.5rem", lineHeight: 1, cursor: "pointer" }}
                onClick={closeHistoryModal}
              >
                ×
              </button>
            </div>

            {historyModal.loading ? (
              <p>Cargando historial...</p>
            ) : historyModal.history && historyModal.history.appointments.length > 0 ? (
              historyModal.history.appointments.map((item) => (
                <div key={item.id} style={{ marginTop: "1rem", padding: "1rem", borderRadius: "0.75rem", background: "#f8f9fa", border: "1px solid #e0e0e0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
                    <div>
                      <p style={{ margin: "0 0 0.5rem", fontWeight: 700 }}>{item.serviceName}</p>
                      <p style={{ margin: "0.25rem 0" }}>
                        {item.appointmentDate} • {item.appointmentTime}
                      </p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p style={{ margin: 0 }}>{item.status}</p>
                      <p style={{ margin: "0.25rem 0", fontWeight: 700 }}>${item.totalPrice.toFixed(2)}</p>
                    </div>
                  </div>
                  {historyModal.history.productsByAppointment?.[item.id] ? (
                    <div style={{ marginTop: "0.75rem" }}>
                      <p style={{ margin: "0 0 0.35rem", fontWeight: 700 }}>Productos registrados</p>
                      <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
                        {historyModal.history.productsByAppointment[item.id].map((product, idx) => (
                          <li key={`${item.id}-${idx}`}>
                            {product.productName} x{product.quantity} • ${product.totalPrice.toFixed(2)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <p>No se encontró historial para este cliente.</p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
