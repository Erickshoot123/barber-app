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
      console.error("Error cargando productos:", error);
      showToast("No se pudo cargar el inventario.", "error");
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
    if (price === null || price <= 0) return "El precio debe ser mayor a 0.";
    const stock = Number(form.stock);
    if (Number.isNaN(stock) || stock < 0) return "El stock debe ser un número válido.";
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
        showToast("Producto actualizado correctamente.", "success");
      } else {
        await createProduct(payload);
        showToast("Producto creado correctamente.", "success");
      }

      setShowForm(false);
      await loadProducts();
    } catch (error) {
      console.error("Error guardando producto:", error);
      setErrorMessage(error.message || "No se pudo guardar el producto.");
      showToast("Error al guardar producto.", "error");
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
      showToast("Producto eliminado.", "success");
      setDeleteTarget(null);
      await loadProducts();
    } catch (error) {
      console.error("Error eliminando producto:", error);
      showToast("No se pudo eliminar producto.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="service-manager-shell">
      <header className="service-manager-header">
        <div>
          <h1>Inventario de Productos</h1>
          <p>Control total de stock, precios e imágenes para productos POS.</p>
        </div>
        <button className="button button-primary" onClick={openNewProduct}>
          Nuevo producto
        </button>
      </header>

      <div className="table-wrapper">
        <table className="services-table">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Precio</th>
              <th>Stock</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  Cargando inventario...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="5" className="cell-centered">
                  No hay productos registrados.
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
                        <p>{product.description || "Sin descripción"}</p>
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
                      {product.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="action-cell">
                    <button className="button button-tertiary" onClick={() => openEditProduct(product)}>
                      Editar
                    </button>
                    <button className="button button-danger" onClick={() => confirmDelete(product)}>
                      Eliminar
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
            <h2>{currentProduct ? "Editar producto" : "Nuevo producto"}</h2>
            <form onSubmit={handleSubmit} className="service-form">
              <label>
                Nombre
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Ej. Cera moldeadora"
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
                Categoría
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  placeholder="Cera / Gel / Mascarilla"
                />
              </label>

              <label>
                Imagen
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
                Activo
              </label>

              {errorMessage && <p className="form-error">{errorMessage}</p>}

              <div className="modal-actions">
                <button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>
                  Cancelar
                </button>
                <button type="submit" className="button button-primary" disabled={submitting}>
                  {submitting ? "Guardando..." : currentProduct ? "Actualizar" : "Crear"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="alertdialog" aria-modal="true">
          <div className="modal-card">
            <h2>Eliminar producto</h2>
            <p>
              Estás a punto de eliminar <strong>{deleteTarget.name}</strong>. Esta acción no se puede deshacer.
            </p>
            <div className="modal-actions">
              <button className="button button-secondary" onClick={() => setDeleteTarget(null)}>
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
