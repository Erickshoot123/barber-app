import { useEffect, useMemo, useState } from "react";
import { getProducts, createProduct, updateProduct, deleteProduct, uploadProductImage } from "../services/productService";
import "./servicios.css";

const initialForm = {
  name: "",
  description: "",
  price: "",
  stock: "",
  category: "",
  image: null,
  isActive: true
};

const parseDecimal = (value) => {
  const normalized = String(value).replace(/,/g, ".").trim();
  const num = Number(normalized);
  return Number.isNaN(num) ? null : Number(num.toFixed(2));
};

export default function Productos() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [currentProduct, setCurrentProduct] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [showForm, setShowForm] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [toast, setToast] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const toastClass = useMemo(() => {
    if (!toast) return "";
    return toast.type === "success" ? "toast-success" : "toast-error";
  }, [toast]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await getProducts();
      setProducts(data);
    } catch (error) {
      console.error("Error loading products:", error);
      showToast("Unable to load inventory.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const openNewProduct = () => {
    setCurrentProduct(null);
    setForm(initialForm);
    setErrorMessage("");
    setShowForm(true);
  };

  const openEditProduct = (product) => {
    setCurrentProduct(product);
    setForm({
      name: product.name || "",
      description: product.description || "",
      price: product.price || "",
      stock: product.stock ?? 0,
      category: product.category || "",
      image: null,
      isActive: !!product.is_active
    });
    setErrorMessage("");
    setShowForm(true);
  };

  const validateForm = () => {
    if (!form.name.trim()) return "El nombre es obligatorio.";
    const price = parseDecimal(form.price);
    if (price === null || price <= 0) return "Price must be greater than 0.";
    const stock = Number(form.stock);
    if (Number.isNaN(stock) || stock < 0) return "Stock must be a valid number.";
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateForm();
    if (validation) {
      setErrorMessage(validation);
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    try {
      let imageUrl = currentProduct?.image_url ?? null;
      if (form.image) {
        imageUrl = await uploadProductImage(form.image);
      }

      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        price: parseDecimal(form.price),
        stock: Number(form.stock),
        category: form.category.trim() || null,
        image_url: imageUrl,
        is_active: Boolean(form.isActive)
      };

      if (currentProduct) {
        await updateProduct(currentProduct.id, payload);
        showToast("Product updated successfully.", "success");
      } else {
        await createProduct(payload);
        showToast("Product created successfully.", "success");
      }

      setShowForm(false);
      await loadProducts();
    } catch (error) {
      console.error("Error saving product:", error);
      setErrorMessage(error.message || "Unable to save the product.");
      showToast("Error saving product.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (product) => {
    setDeleteTarget(product);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteProduct(deleteTarget.id);
      showToast("Product deleted.", "success");
      setDeleteTarget(null);
      await loadProducts();
    } catch (error) {
      console.error("Error deleting product:", error);
      showToast("Unable to delete product.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="service-manager-shell">
      <header className="service-manager-header">
        <div>
          <h1>Product Inventory</h1>
          <p>Full control of stock, prices, and images for POS products.</p>
        </div>
        <button className="button button-primary" onClick={openNewProduct}>
          New Product
        </button>
      </header>

      <div className="table-wrapper">
        <table className="services-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  Loading inventory...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  No products registered.
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="product-list-item">
                      {product.image_url ? (
                        <img src={product.image_url} alt={product.name} />
                      ) : (
                        <div className="product-image-placeholder">IMG</div>
                      )}
                      <div>
                        <strong>{product.name}</strong>
                        <p>{product.description || "No description"}</p>
                      </div>
                    </div>
                  </td>
                  <td>${Number(product.price).toFixed(2)}</td>
                  <td>
                    <span className={`stock-pill ${product.stock < 5 ? "low-stock" : ""}`}>
                      {product.stock}
                    </span>
                  </td>
                  <td>
                    <span className={`status-pill ${product.is_active ? "active" : "inactive"}`}>
                      {product.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="action-cell">
                    <button className="button button-tertiary" onClick={() => openEditProduct(product)}>
                      Edit
                    </button>
                    <button className="button button-danger" onClick={() => confirmDelete(product)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card product-modal">
            <h2>{currentProduct ? "Edit product" : "New product"}</h2>
            <form onSubmit={handleSubmit} className="service-form">
              <label>
                Name
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Styling wax"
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
                  placeholder="99.00"
                  required
                />
              </label>

              <label>
                Stock
                <input
                  type="number"
                  step="1"
                  value={form.stock}
                  onChange={(e) => setForm((prev) => ({ ...prev, stock: e.target.value }))}
                  placeholder="0"
                  required
                />
              </label>

              <label>
                Category
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  placeholder="Wax / Gel / Mask"
                />
              </label>

              <label>
                Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.files?.[0] ?? null }))}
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
                <button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={submitting}>
                  {submitting ? "Saving..." : currentProduct ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="alertdialog" aria-modal="true">
          <div className="modal-card">
            <h2>Delete product</h2>
            <p>
              You are about to delete <strong>{deleteTarget.name}</strong>. This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="button button-secondary" onClick={() => setDeleteTarget(null)}>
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
