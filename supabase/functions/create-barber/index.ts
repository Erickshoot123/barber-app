// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const SUPER_ROLE_ERROR = "No autorizado. Debes usar una sesión de administrador válida.";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const jsonHeaders = {
  "Content-Type": "application/json"
};

const buildResponse = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: jsonHeaders });

async function getAdminUserId(authToken) {
  if (!SUPABASE_URL || !authToken) return null;

  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${authToken}`
    }
  });

  if (!response.ok) {
    return null;
  }

  const user = await response.json();
  return user?.id || null;
}

async function getRoleNameForUser(userId) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/user_roles?select=role_id&user_id=eq.${userId}`,
    {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      }
    }
  );

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const roleId = Array.isArray(data) && data[0]?.role_id ? data[0].role_id : null;
  if (!roleId) {
    return null;
  }

  const roleRes = await fetch(`${SUPABASE_URL}/rest/v1/roles?select=name&id=eq.${roleId}`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
    }
  });

  if (!roleRes.ok) {
    return null;
  }

  const roleData = await roleRes.json();
  return Array.isArray(roleData) && roleData[0]?.name ? roleData[0].name : null;
}

async function getBarberRoleId() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;

  const response = await fetch(`${SUPABASE_URL}/rest/v1/roles?select=id&name=eq.barber`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
    }
  });

  if (!response.ok) return null;

  const data = await response.json();
  return Array.isArray(data) && data[0]?.id ? data[0].id : null;
}

async function handler(req) {
  if (req.method !== "POST") {
    return buildResponse({ error: "Method not allowed" }, 405);
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return buildResponse({ error: "Missing required environment variables" }, 500);
  }

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.replace("Bearer ", "") : null;
  if (!token) {
    return buildResponse({ error: SUPER_ROLE_ERROR }, 401);
  }

  const adminUserId = await getAdminUserId(token);
  if (!adminUserId) {
    return buildResponse({ error: SUPER_ROLE_ERROR }, 401);
  }

  const roleName = await getRoleNameForUser(adminUserId);
  if (roleName !== "admin") {
    return buildResponse({ error: SUPER_ROLE_ERROR }, 403);
  }

  let payload;
  try {
    payload = await req.json();
  } catch {
    return buildResponse({ error: "Request body inválido." }, 400);
  }

  const name = String(payload?.name || "").trim();
  const email = String(payload?.email || "").trim();
  const password = String(payload?.password || "");

  if (!name || !email || !password || password.length < 8) {
    return buildResponse({ error: "Se requieren nombre, correo y contraseña válida (mínimo 8 caracteres)." }, 400);
  }

  const createUserRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email, password, email_confirm: true })
  });

  const createUserJson = await createUserRes.json();
  if (!createUserRes.ok || !createUserJson?.id) {
    console.error("createUser failed", createUserRes.status, createUserJson);
    return buildResponse({ error: createUserJson?.message || "No se pudo crear el usuario de barbero." }, 500);
  }

  const newUserId = createUserJson.id;

  const barberInsertRes = await fetch(`${SUPABASE_URL}/rest/v1/barbers`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify([{ user_id: newUserId, name, is_available: true }])
  });

  const barberInsertJson = await barberInsertRes.json();
  if (!barberInsertRes.ok || !Array.isArray(barberInsertJson) || !barberInsertJson[0]?.id) {
    console.error("barber insert failed", barberInsertRes.status, barberInsertJson);
    return buildResponse({ error: barberInsertJson?.message || "No se pudo crear el registro de barbero." }, 500);
  }

  const barberRoleId = await getBarberRoleId();
  if (!barberRoleId) {
    return buildResponse({ error: "No se encontró el rol de barbero en el sistema." }, 500);
  }

  const roleInsertRes = await fetch(`${SUPABASE_URL}/rest/v1/user_roles`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify([{ user_id: newUserId, role_id: barberRoleId }])
  });

  const roleInsertJson = await roleInsertRes.json();
  if (!roleInsertRes.ok) {
    console.error("user_roles insert failed", roleInsertRes.status, roleInsertJson);
    return buildResponse({ error: "No se pudo asignar el rol de barbero." }, 500);
  }

  return buildResponse({ success: true, barber: barberInsertJson[0] });
}

serve(handler);
