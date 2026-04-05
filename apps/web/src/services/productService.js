import { supabase } from "./supabaseClient";

const STORAGE_BUCKET = "product-images";

export async function uploadProductImage(file) {
  if (!supabase || !file) return null;

  const safeName = `${Date.now()}_${file.name.replace(/\s+/g, "_")}`;
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(safeName, file, { cacheControl: "3600", upsert: false });

  if (error) {
    throw error;
  }

  const { data: publicData, error: publicError } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(safeName);

  if (publicError) {
    throw publicError;
  }

  return publicData?.publicUrl ?? null;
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
    productName: sale.products?.name ?? "Producto",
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

  const { data, error } = await supabase.from("products").insert([payload]);
  if (error) {
    throw error;
  }
  return data?.[0] ?? null;
}

export async function updateProduct(id, payload) {
  if (!supabase) return null;

  const { data, error } = await supabase.from("products").update(payload).eq("id", id);
  if (error) {
    throw error;
  }
  return data?.[0] ?? null;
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
    throw new Error("Stock insuficiente para completar la venta.");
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
