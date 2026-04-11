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
import RescheduleModal from "../common/RescheduleModal";

const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_chair: "In chair",
  completed: "Completed",
  no_show: "No show",
  cancelled: "Cancelled"
};

const ACTION_LABELS = {
  pending: "Confirm",
  confirmed: "Start service",
  in_chair: "Finish",
  no_show: "Mark no-show"
};

const PAYMENT_METHODS = ["Cash", "Card", "Other"];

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
  const [rescheduleId, setRescheduleId] = useState(null);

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
      setError(fetchError.message || "Unable to load appointments.");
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
          const message = `New appointment for ${appointment.appointment_time} with ${appointment.customer_name || "customer"}.`;
          setPushMessage(message);

          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("New appointment assigned", {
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
      setActionMessage(`Appointment ${STATUS_LABELS[appointment.status]} updated to ${STATUS_LABELS[nextStatus]}.`);
      await loadData();
    } catch (statusError) {
      setError(statusError.message || "Unable to update the status.");
    } finally {
      setLoading(false);
    }
  };

  const handleNoShow = async (appointment) => {
    try {
      setLoading(true);
      await updateAppointmentStatus(appointment.id, "no_show");
      setActionMessage("No-show recorded and schedule updated.");
      await loadData();
    } catch (statusError) {
      setError(statusError.message || "Unable to mark no-show.");
    } finally {
      setLoading(false);
    }
  };

  const handleShowHistory = async (appointment) => {
    if (!appointment?.customer_phone) {
      setError("No contact information available for this customer.");
      return;
    }

    setHistoryModal({ open: true, appointment, history: null, loading: true });
    try {
      const history = await getGuestCustomerHistory(appointment.customer_phone, appointment.id);
      setHistoryModal({ open: true, appointment, history, loading: false });
    } catch (historyError) {
      setHistoryModal({ open: true, appointment, history: null, loading: false });
      setError(historyError.message || "Unable to load customer history.");
    }
  };

  const closeHistoryModal = () => {
    setHistoryModal({ open: false, appointment: null, history: null, loading: false });
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === "undefined") {
      setError("This browser does not support notifications.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === "granted") {
        setActionMessage("Notifications enabled. We will notify you when a new appointment arrives.");
      } else {
        setActionMessage("Notifications were not enabled.");
      }
    } catch (notifyError) {
      setError("Unable to request notification permissions.");
    }
  };

  const handleCompleteWithProducts = async () => {
    if (!modalState.appointment) return;

    try {
      setLoading(true);
      await completeAppointmentWithProductSales(modalState.appointment.id, selectedItems);
      setActionMessage("Appointment completed and product sales recorded.");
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
      setError(completeError.message || "Unable to complete the appointment.");
    } finally {
      setLoading(false);
    }
  };

  if (!barberId) {
    return <p>Select a barber to view their schedule.</p>;
  }

  return (
    <section style={{ padding: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
        <div>
          <h2>Barber daily schedule</h2>
          <p>Date: {appointmentDate}</p>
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
          Notifications: {notificationPermission === "granted" ? "enabled" : notificationPermission === "denied" ? "blocked" : "pending"}
        </span>
        {notificationPermission !== "granted" ? (
          <button
            style={{ padding: "0.55rem 1rem", borderRadius: "0.75rem", border: "none", background: "#2d98da", color: "white", cursor: "pointer" }}
            onClick={requestNotificationPermission}
          >
            Request notifications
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
        <p>Loading appointments...</p>
      ) : appointments.length === 0 ? (
        <p>No appointments for this date.</p>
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
                  <p style={{ margin: "0.25rem 0" }}>{appointment.customer_name || "Customer"}</p>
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
                    {ACTION_LABELS[appointment.status] ?? "Update"}
                  </button>
                ) : null}

                {appointment.status === "pending" || appointment.status === "confirmed" ? (
                  <button
                    style={{ padding: "0.65rem 1rem", borderRadius: "0.75rem", border: "1px solid #ccc", background: "white", color: "#333", cursor: "pointer" }}
                    onClick={() => handleNoShow(appointment)}
                  >
                    Mark no-show
                  </button>
                ) : null}

                {appointment.status === "pending" || appointment.status === "confirmed" ? (
                  <button
                    style={{ padding: "0.65rem 1rem", borderRadius: "0.75rem", border: "none", background: "#c8a96e", color: "#0a0a0a", cursor: "pointer", fontWeight: 700 }}
                    onClick={() => setRescheduleId(appointment.id)}
                  >
                    Reschedule
                  </button>
                ) : null}

                {appointment.customer_phone ? (
                  <button
                    style={{ padding: "0.65rem 1rem", borderRadius: "0.75rem", border: "1px solid #8e44ad", background: "white", color: "#8e44ad", cursor: "pointer" }}
                    onClick={() => handleShowHistory(appointment)}
                  >
                    View customer history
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
            <h3>Complete appointment</h3>
            <p>Customer: {modalState.appointment.customer_name}</p>
            <p>Service: {modalState.appointment.serviceName}</p>
            <div style={{ margin: "1rem 0" }}>
              <label style={{ display: "block", marginBottom: "0.75rem" }}>
                Payment method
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
                <p style={{ margin: "0 0 0.75rem" }}>Products consumed</p>
                {availableItems.length === 0 ? (
                  <p style={{ margin: 0 }}>No products available for sale.</p>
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
                Cancel
              </button>
              <button
                style={{ padding: "0.75rem 1rem", borderRadius: "0.75rem", border: "none", background: "#0097e6", color: "white", cursor: "pointer" }}
                onClick={handleCompleteWithProducts}
              >
                Finish appointment
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {rescheduleId ? (
        <RescheduleModal
          appointmentId={rescheduleId}
          onConfirm={() => { setRescheduleId(null); loadData(); }}
          onClose={() => setRescheduleId(null)}
        />
      ) : null}

      {historyModal.open ? (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem", zIndex: 1100 }}>
          <div style={{ width: "min(760px,100%)", background: "white", borderRadius: "1rem", padding: "1.5rem", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
              <div>
                <h3>Customer history</h3>
                <p style={{ margin: 0 }}>
                  {historyModal.appointment?.customer_name || "Customer"} • {historyModal.appointment?.customer_phone}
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
              <p>Loading history...</p>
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
                      <p style={{ margin: "0 0 0.35rem", fontWeight: 700 }}>Registered products</p>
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
              <p>No history found for this customer.</p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
