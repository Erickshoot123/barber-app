import { useEffect, useMemo, useState } from "react";
import {
  createBarber,
  deleteBarber,
  getBarbers,
  toggleBarberAvailability,
  updateBarber
} from "../services/barbersService";
import ServiceError from "../components/common/ServiceError";
import "./AdminBarbers.css";

const initialForm = {
  name: "",
  email: "",
  password: ""
};

export default function AdminBarbers() {
  const [barbers, setBarbers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [editBarberId, setEditBarberId] = useState(null);
  const [editName, setEditName] = useState("");

  const toastClass = useMemo(() => {
    if (!toast) return "";
    return toast.type === "success" ? "toast-success" : "toast-error";
  }, [toast]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3200);
  };

  const loadBarbers = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getBarbers();
      setBarbers(data);
    } catch (loadError) {
      console.error("Error loading barbers:", loadError);
      setError(loadError?.message || "Unable to load the barber list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBarbers();
  }, []);

  const resetForm = () => {
    setForm(initialForm);
  };

  const handleEdit = (barber) => {
    setEditBarberId(barber.id);
    setEditName(barber.name ?? "");
  };

  const handleSaveName = async () => {
    if (!editName.trim()) {
      showToast("Name cannot be empty.", "error");
      return;
    }

    setSubmitting(true);
    try {
      await updateBarber(editBarberId, { name: editName.trim() });
      showToast("Name updated successfully.");
      setEditBarberId(null);
      setEditName("");
      await loadBarbers();
    } catch (updateError) {
      console.error("Error updating barber:", updateError);
      showToast(updateError?.message || "Unable to update the barber.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelEdit = () => {
    setEditBarberId(null);
    setEditName("");
  };

  const handleToggleAvailability = async (barberId, currentValue) => {
    setSubmitting(true);
    try {
      await toggleBarberAvailability(barberId, currentValue);
      showToast("Availability updated.");
      await loadBarbers();
    } catch (toggleError) {
      console.error("Error updating availability:", toggleError);
      showToast(toggleError?.message || "Unable to update availability.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (barber) => {
    const confirmed = window.confirm(`Delete barber ${barber.name}? This action cannot be undone.`);
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await deleteBarber(barber.id);
      showToast("Barber deleted successfully.");
      await loadBarbers();
    } catch (deleteError) {
      console.error("Error deleting barber:", deleteError);
      showToast(deleteError?.message || "Unable to delete the barber.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenModal = () => {
    resetForm();
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    resetForm();
  };

  const handleSubmitNewBarber = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      setError("All fields are required.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);

    try {
      await createBarber({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      showToast("Barber created successfully.");
      handleCloseModal();
      await loadBarbers();
    } catch (createError) {
      console.error("Error creating barber:", createError);
      setError(createError?.message || "Unable to create the barber.");
    } finally {
      setSubmitting(false);
    }
  };

  if (error && barbers.length === 0 && !loading) {
    return <ServiceError onRetry={loadBarbers} />;
  }

  return (
    <section className="barbers-shell">
      <header className="barbers-header">
        <div>
          <p className="section-tag">Administration</p>
          <h1>Barber Management</h1>
          <p>Manage barbers, availability, and user details.</p>
        </div>
        <button className="button button-primary" type="button" onClick={handleOpenModal} disabled={submitting}>
          Add Barber
        </button>
      </header>

      <div className="barbers-table-shell">
        <div className="table-header-row">
          <span>{barbers.length} barber(s)</span>
          {error ? <span className="table-error">{error}</span> : null}
        </div>

        <div className="table-wrapper">
          <table className="barbers-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Available</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4" className="cell-centered">
                    Loading barbers...
                  </td>
                </tr>
              ) : barbers.length === 0 ? (
                <tr>
                  <td colSpan="4" className="cell-centered">
                    No barbers registered.
                  </td>
                </tr>
              ) : (
                barbers.map((barber) => (
                  <tr key={barber.id}>
                    <td>
                      {editBarberId === barber.id ? (
                        <input
                          className="inline-input"
                          type="text"
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          disabled={submitting}
                        />
                      ) : (
                        barber.name
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`toggle-button ${barber.is_available ? "active" : "inactive"}`}
                        onClick={() => handleToggleAvailability(barber.id, barber.is_available)}
                        disabled={submitting}
                      >
                        {barber.is_available ? "Yes" : "No"}
                      </button>
                    </td>
                    <td>{new Date(barber.created_at).toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" })}</td>
                    <td className="action-cell">
                      {editBarberId === barber.id ? (
                        <>
                          <button className="button button-primary" type="button" onClick={handleSaveName} disabled={submitting}>
                            Save
                          </button>
                          <button className="button button-tertiary" type="button" onClick={handleCancelEdit} disabled={submitting}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="button button-secondary" type="button" onClick={() => handleEdit(barber)} disabled={submitting}>
                            Edit
                          </button>
                          <button className="button button-danger" type="button" onClick={() => handleDelete(barber)} disabled={submitting}>
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>Add Barber</h2>
            <form className="service-form" onSubmit={handleSubmitNewBarber}>
              <label>
                Name
                <input
                  type="text"
                  value={form.name}
                  onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                  disabled={submitting}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                  disabled={submitting}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={form.password}
                  onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                  disabled={submitting}
                />
              </label>
              {error ? <p className="form-error">{error}</p> : null}
              <div className="modal-actions">
                <button className="button button-secondary" type="button" onClick={handleCloseModal} disabled={submitting}>
                  Cancel
                </button>
                <button className="button button-primary" type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Create Barber"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {toast ? <div className={`toast ${toastClass}`}>{toast.message}</div> : null}
    </section>
  );
}
