import { supabase } from "./supabaseClient";

const STORAGE_BUCKET = "product-images";

export async function uploadProductImage(productId, file) {
  if (!supabase || !file) return null;

  const ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
  const safePath = `products/${productId}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(safePath, file, { cacheControl: "3600", upsert: false });

  if (uploadError) throw uploadError;

  const { data: publicData } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(safePath);

  return publicData?.publicUrl ?? null;
}

export async function deleteProductImage(imageUrl) {
  if (!supabase || !imageUrl) return;

  // Extract storage path from the public URL
  // URL shape: https://<ref>.supabase.co/storage/v1/object/public/product-images/<path>
  const marker = `/${STORAGE_BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return;

  const storagePath = imageUrl.slice(idx + marker.length);

  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .remove([storagePath]);

  if (error) {
    // Non-fatal: log but don't throw so product deletion still succeeds
    if (import.meta.env.DEV) console.warn("deleteProductImage:", error.message);
  }
}

export async function getProducts() {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, stock, category, image_url, is_active, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((item) => ({
    ...item,
    price: Number(item.price ?? 0).toFixed(2)
  }));
}

export async function getProductsForSale() {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .gt("stock", 0)
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []).map((item) => ({
    ...item,
    price: Number(item.price ?? 0)
  }));
}

export async function getBarberTodaySales(barberId) {
  if (!supabase || !barberId) return [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayDate = today.toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("product_sales")
    .select("id, product_id, quantity, total_price, payment_method, created_at, products(name)")
    .eq("barber_id", barberId)
    .eq("created_at::date", todayDate)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((sale) => ({
    id: sale.id,
    productName: sale.products?.name ?? "Product",
    quantity: Number(sale.quantity ?? 0),
    totalPrice: Number(sale.total_price ?? 0),
    paymentMethod: sale.payment_method
  }));
}

export async function getBarberByUserId(userId) {
  if (!supabase || !userId) return null;

  const { data, error } = await supabase
    .from("barbers")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data?.id ?? null;
}

export async function createProduct(payload) {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("products")
    .insert([payload])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProduct(id, payload) {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("products")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProduct(id) {
  if (!supabase) return null;

  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    throw error;
  }
  return true;
}

export async function createProductSale({ productId, barberId, quantity, totalPrice, paymentMethod }) {
  if (!supabase) return null;

  const { data: productData, error: stockSelectError } = await supabase
    .from("products")
    .select("stock")
    .eq("id", productId)
    .single();

  if (stockSelectError) {
    throw stockSelectError;
  }

  const currentStock = Number(productData?.stock ?? 0);
  if (currentStock < quantity) {
    throw new Error("Insufficient stock to complete the sale.");
  }

  const { data, error } = await supabase.from("product_sales").insert([
    {
      barber_id: barberId,
      product_id: productId,
      quantity,
      total_price: totalPrice,
      payment_method: paymentMethod
    }
  ]);

  if (error) {
    throw error;
  }

  const { error: stockError } = await supabase
    .from("products")
    .update({ stock: currentStock - quantity })
    .eq("id", productId);

  if (stockError) {
    throw stockError;
  }

  return data?.[0] ?? null;
}

export async function getTodayProductSalesRevenue() {
  if (!supabase) {
    return { cashTotal: 0, terminalTotal: 0, otherTotal: 0, totalRevenue: 0 };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const startIso = today.toISOString();
  const endIso = tomorrow.toISOString();

  const { data, error } = await supabase
    .from("product_sales")
    .select("payment_method, total_price")
    .gte("created_at", startIso)
    .lt("created_at", endIso);

  if (error) {
    throw error;
  }

  const totals = (data ?? []).reduce(
    (acc, row) => {
      const value = Number(row.total_price ?? 0);
      const method = String(row.payment_method ?? "").toLowerCase();

      if (method.includes("efectivo")) {
        acc.cashTotal += value;
      } else if (method.includes("terminal")) {
        acc.terminalTotal += value;
      } else {
        acc.otherTotal += value;
      }

      acc.totalRevenue += value;
      return acc;
    },
    { cashTotal: 0, terminalTotal: 0, otherTotal: 0, totalRevenue: 0 }
  );

  return totals;
}
