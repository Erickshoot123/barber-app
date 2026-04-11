import { useEffect, useMemo, useRef, useState } from "react";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
  deleteProductImage
} from "../services/productService";
import "./servicios.css";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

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

  // Image upload state
  const [imagePreview, setImagePreview] = useState(null);
  const [imageError, setImageError] = useState("");
  const fileInputRef = useRef(null);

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
    setImagePreview(null);
    setImageError("");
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
    setImagePreview(product.image_url || null);
    setImageError("");
    setShowForm(true);
  };

  const validateForm = () => {
    if (!form.name.trim()) return "Product name is required.";
    const price = parseDecimal(form.price);
    if (price === null || price <= 0) return "Price must be greater than 0.";
    const stock = Number(form.stock);
    if (Number.isNaN(stock) || stock < 0) return "Stock must be a valid number.";
    return "";
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0] ?? null;
    setImageError("");

    if (!file) {
      setImagePreview(currentProduct?.image_url || null);
      setForm((prev) => ({ ...prev, image: null }));
      return;
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      setImageError("Only JPEG, PNG, and WebP images are allowed.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setImageError("Image must be smaller than 2 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Generate preview
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);

    setForm((prev) => ({ ...prev, image: file }));
  };

  const clearImageSelection = () => {
    setForm((prev) => ({ ...prev, image: null }));
    setImagePreview(currentProduct?.image_url || null);
    setImageError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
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
      if (currentProduct) {
        // ── Edit existing product ──
        let imageUrl = currentProduct.image_url ?? null;

        if (form.image) {
          // Delete old image first (non-fatal)
          if (currentProduct.image_url) {
            await deleteProductImage(currentProduct.image_url);
          }
          imageUrl = await uploadProductImage(currentProduct.id, form.image);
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

        await updateProduct(currentProduct.id, payload);
        showToast("Product updated successfully.", "success");
      } else {
        // ── Create new product ──
        const payload = {
          name: form.name.trim(),
          description: form.description.trim() || null,
          price: parseDecimal(form.price),
          stock: Number(form.stock),
          category: form.category.trim() || null,
          image_url: null,
          is_active: Boolean(form.isActive)
        };

        const newProduct = await createProduct(payload);

        // Upload image after we have the product ID
        if (form.image && newProduct?.id) {
          const imageUrl = await uploadProductImage(newProduct.id, form.image);
          if (imageUrl) {
            await updateProduct(newProduct.id, { image_url: imageUrl });
          }
        }

        showToast("Product created successfully.", "success");
      }

      setShowForm(false);
      await loadProducts();
    } catch (error) {
      console.error("Error saving product:", error);
      setErrorMessage(error.message || "Unable to save the product.");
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
      // Delete image from storage (non-fatal)
      if (deleteTarget.image_url) {
        await deleteProductImage(deleteTarget.image_url);
      }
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
                  <div className="prod-skeleton-rows">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="prod-skeleton-row">
                        <div className="skeleton prod-skel-img" />
                        <div className="skeleton prod-skel-text" />
                      </div>
                    ))}
                  </div>
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  <div className="prod-empty-state">
                    <span>📦</span>
                    <p>No products registered.</p>
                    <button className="button button-primary" onClick={openNewProduct}>
                      Add first product
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="product-list-item">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="prod-thumb"
                          loading="lazy"
                          onError={(e) => {
                            e.target.style.display = "none";
                            e.target.nextSibling.style.display = "grid";
                          }}
                        />
                      ) : null}
                      <div
                        className="product-image-placeholder"
                        style={{ display: product.image_url ? "none" : "grid" }}
                      >
                        📦
                      </div>
                      <div>
                        <strong>{product.name}</strong>
                        <p>{product.description || "No description"}</p>
                      </div>
                    </div>
                  </td>
                  <td>${Number(product.price).toFixed(2)}</td>
                  <td>
                    <span className={`stock-pill ${product.stock < 5 ? "low-stock" : ""}`}>
                      {product.stock} {product.stock < 5 ? "⚠" : ""}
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

      {/* ── Product form modal ── */}
      {showForm ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card product-modal">
            <h2>{currentProduct ? "Edit product" : "New product"}</h2>
            <form onSubmit={handleSubmit} className="service-form">

              {/* Image upload */}
              <div className="prod-image-section">
                <p className="prod-image-label">Product image</p>

                {imagePreview ? (
                  <div className="prod-preview-wrapper">
                    <img src={imagePreview} alt="Preview" className="prod-preview-img" />
                    <button
                      type="button"
                      className="prod-preview-remove"
                      onClick={clearImageSelection}
                      title="Remove image"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <label className="prod-upload-area" htmlFor="prod-file-input">
                    <span className="prod-upload-icon">📷</span>
                    <span className="prod-upload-text">Click to upload</span>
                    <span className="prod-upload-hint">JPEG · PNG · WebP · max 2 MB</span>
                  </label>
                )}

                <input
                  id="prod-file-input"
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="prod-file-hidden"
                  onChange={handleImageChange}
                />

                {imageError ? <p className="form-error" style={{ marginTop: "0.4rem" }}>{imageError}</p> : null}
              </div>

              <label>
                Name *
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

              <div className="prod-form-row">
                <label>
                  Price *
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.price}
                    onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                    placeholder="99.00"
                    required
                  />
                </label>
                <label>
                  Stock *
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm((prev) => ({ ...prev, stock: e.target.value }))}
                    placeholder="0"
                    required
                  />
                </label>
              </div>

              <label>
                Category
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  placeholder="Wax / Gel / Mask"
                />
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                />
                Active (visible in POS)
              </label>

              {errorMessage ? <p className="form-error">{errorMessage}</p> : null}

              <div className="modal-actions">
                <button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={submitting || !!imageError}>
                  {submitting ? "Saving…" : currentProduct ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* ── Delete confirm modal ── */}
      {deleteTarget ? (
        <div className="modal-backdrop" role="alertdialog" aria-modal="true">
          <div className="modal-card">
            <h2>Delete product</h2>
            <p>
              You are about to delete <strong>{deleteTarget.name}</strong>.
              {deleteTarget.image_url ? " The product image will also be deleted." : ""}{" "}
              This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="button button-secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button className="button button-danger" onClick={handleDelete} disabled={submitting}>
                {submitting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? <div className={`toast ${toastClass}`}>{toast.message}</div> : null}
    </section>
  );
}
