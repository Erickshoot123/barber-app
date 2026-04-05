import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../services/supabaseClient";
import "../../pages/servicios.css";

const initialForm = {
  name: "",
  description: "",
  price: "",
  duration: "",
  category: "",
  isActive: true
};

function parseDecimal(value) {
  const normalized = String(value).replace(/,/g, ".").trim();
  const num = Number(normalized);
  if (Number.isNaN(num)) {
    return null;
  }
  return Number(num.toFixed(2));
}

export default function ServicesManager() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [currentServiceId, setCurrentServiceId] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [toast, setToast] = useState(null);
  const [deleteService, setDeleteService] = useState(null);

  const toastClass = useMemo(() => {
    if (!toast) return "";
    return toast.type === "success" ? "toast-success" : "toast-error";
  }, [toast]);

  const setToastMessage = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchServices = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("services")
        .select("id, name, description, duration_minutes, price, category, is_active")
        .order("name", { ascending: true });

      if (error) throw error;
      setServices(
        (data ?? []).map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          durationMinutes: Number(item.duration_minutes ?? 0),
          price: Number(item.price ?? 0).toFixed(2),
          category: item.category ?? "",
          isActive: item.is_active
        }))
      );
    } catch (error) {
      console.error("Error al cargar servicios:", error);
      setToastMessage("No se pudo cargar servicios. Revisa conexión Supabase.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const openCreateModal = () => {
    setModalMode("create");
    setForm(initialForm);
    setCurrentServiceId(null);
    setErrorMessage("");
    setShowModal(true);
  };

  const openEditModal = (service) => {
    setModalMode("edit");
    setCurrentServiceId(service.id);
    setForm({
      name: service.name,
      description: service.description ?? "",
      price: service.price,
      duration: service.durationMinutes,
      category: service.category ?? "",
      isActive: !!service.isActive
    });
    setErrorMessage("");
    setShowModal(true);
  };

  const validateForm = () => {
    if (!form.name.trim()) {
      return "Nombre del servicio es obligatorio.";
    }
    const price = parseDecimal(form.price);
    if (price === null || price <= 0) {
      return "Precio debe ser numérico y mayor a 0.";
    }
    const duration = Number(form.duration);
    if (Number.isNaN(duration) || duration <= 0) {
      return "Duración debe ser un entero positivo.";
    }
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      price: parseDecimal(form.price),
      duration_minutes: Number(form.duration),
      category: form.category.trim() || null,
      is_active: Boolean(form.isActive)
    };

    setSubmitting(true);
    try {
      if (modalMode === "create") {
        const { error } = await supabase.from("services").insert(payload);
        if (error) throw error;
        setToastMessage("Servicio creado con éxito", "success");
      } else if (modalMode === "edit" && currentServiceId) {
        const { error } = await supabase
          .from("services")
          .update(payload)
          .eq("id", currentServiceId);
        if (error) throw error;
        setToastMessage("Servicio actualizado con éxito", "success");
      }

      setShowModal(false);
      await fetchServices();
    } catch (error) {
      console.error("Error guardando servicio:", error);
      setErrorMessage(error.message || "No se pudo guardar el servicio.");
      setToastMessage("Error al guardar servicio", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (service) => {
    setDeleteService(service);
  };

  const handleDelete = async () => {
    if (!deleteService) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("services").delete().eq("id", deleteService.id);
      if (error) throw error;
      setToastMessage("Servicio eliminado con éxito", "success");
      setDeleteService(null);
      await fetchServices();
    } catch (error) {
      console.error("Error eliminando servicio:", error);
      setToastMessage("No se pudo eliminar servicio", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setErrorMessage("");
  };

  const closeDeleteModal = () => {
    setDeleteService(null);
  };

  return (
    <section className="service-manager-shell">
      <header className="service-manager-header">
        <h1>Administración de Servicios</h1>
        <button className="button button-primary" onClick={openCreateModal}>
          Nuevo Servicio
        </button>
      </header>

      <div className="table-wrapper">
        <table className="services-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Precio (MXN)</th>
              <th>Duración (min)</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  Cargando servicios...
                </td>
              </tr>
            ) : services.length === 0 ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  No hay servicios registrados.
                </td>
              </tr>
            ) : (
              services.map((service) => (
                <tr key={service.id}>
                  <td>{service.name}</td>
                  <td>{Number(service.price).toFixed(2)}</td>
                  <td>{service.durationMinutes}</td>
                  <td>
                    <span className={`status-pill ${service.isActive ? "active" : "inactive"}`}>
                      {service.isActive ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="action-cell">
                    <button className="button button-tertiary" onClick={() => openEditModal(service)}>
                      Editar
                    </button>
                    <button className="button button-danger" onClick={() => confirmDelete(service)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>{modalMode === "create" ? "Nuevo Servicio" : "Editar Servicio"}</h2>
            <form onSubmit={handleSubmit} className="service-form">
              <label>
                Nombre
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Ej. Corte Premium"
                  required
                />
              </label>

              <label>
                Descripción
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Opcional"
                />
              </label>

              <label>
                Precio
                <input
                  type="number"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="14.00"
                  required
                />
              </label>

              <label>
                Duración (min)
                <input
                  type="number"
                  step="1"
                  value={form.duration}
                  onChange={(e) => setForm((prev) => ({ ...prev, duration: e.target.value }))}
                  placeholder="45"
                  required
                />
              </label>

              <label>
                Categoría
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  placeholder="Corte / Barba / Combo"
                />
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                />
                Activo
              </label>

              {errorMessage && <p className="form-error">{errorMessage}</p>}

              <div className="modal-actions">
                <button type="button" className="button button-secondary" onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" className="button button-primary" disabled={submitting}>
                  {submitting ? "Guardando..." : modalMode === "create" ? "Crear" : "Actualizar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteService && (
        <div className="modal-backdrop" role="alertdialog" aria-modal="true">
          <div className="modal-card">
            <h2>Confirmar Eliminación</h2>
            <p>
              Estás a punto de eliminar el servicio <strong>{deleteService.name}</strong>. Esta acción no se
              puede deshacer.
            </p>
            <div className="modal-actions">
              <button className="button button-secondary" onClick={closeDeleteModal}>
                Cancelar
              </button>
              <button className="button button-danger" onClick={handleDelete} disabled={submitting}>
                {submitting ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toastClass}`}>{toast.message}</div>}
    </section>
  );
}
