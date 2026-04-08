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
      console.error("Error loading services:", error);
      setToastMessage("Unable to load services. Check your Supabase connection.", "error");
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
      return "Service name is required.";
    }
    const price = parseDecimal(form.price);
    if (price === null || price <= 0) {
      return "Price must be a number greater than 0.";
    }
    const duration = Number(form.duration);
    if (Number.isNaN(duration) || duration <= 0) {
      return "Duration must be a positive integer.";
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
        setToastMessage("Service created successfully", "success");
      } else if (modalMode === "edit" && currentServiceId) {
        const { error } = await supabase
          .from("services")
          .update(payload)
          .eq("id", currentServiceId);
        if (error) throw error;
        setToastMessage("Service updated successfully", "success");
      }

      setShowModal(false);
      await fetchServices();
    } catch (error) {
      console.error("Error saving service:", error);
      setErrorMessage(error.message || "Unable to save the service.");
      setToastMessage("Error saving service", "error");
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
      setToastMessage("Service deleted successfully", "success");
      setDeleteService(null);
      await fetchServices();
    } catch (error) {
      console.error("Error deleting service:", error);
      setToastMessage("Unable to delete service", "error");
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
        <h1>Service Management</h1>
        <button className="button button-primary" onClick={openCreateModal}>
          New Service
        </button>
      </header>

      <div className="table-wrapper">
        <table className="services-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Price (USD)</th>
              <th>Duration (min)</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  Loading services...
                </td>
              </tr>
            ) : services.length === 0 ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  No services registered.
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
                      {service.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="action-cell">
                    <button className="button button-tertiary" onClick={() => openEditModal(service)}>
                      Edit
                    </button>
                    <button className="button button-danger" onClick={() => confirmDelete(service)}>
                      Delete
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
            <h2>{modalMode === "create" ? "New Service" : "Edit Service"}</h2>
            <form onSubmit={handleSubmit} className="service-form">
              <label>
                Name
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Premium cut"
                  required
                />
              </label>

              <label>
                Description
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional"
                />
              </label>

              <label>
                Price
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
                Duration (min)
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
                Category
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  placeholder="Cut / Beard / Combo"
                />
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                />
                Active
              </label>

              {errorMessage && <p className="form-error">{errorMessage}</p>}

              <div className="modal-actions">
                <button type="button" className="button button-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={submitting}>
                  {submitting ? "Saving..." : modalMode === "create" ? "Create" : "Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteService && (
        <div className="modal-backdrop" role="alertdialog" aria-modal="true">
          <div className="modal-card">
            <h2>Confirm Deletion</h2>
            <p>
              You are about to delete the service <strong>{deleteService.name}</strong>. This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="button button-secondary" onClick={closeDeleteModal}>
                Cancel
              </button>
              <button className="button button-danger" onClick={handleDelete} disabled={submitting}>
                {submitting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toastClass}`}>{toast.message}</div>}
    </section>
  );
}
