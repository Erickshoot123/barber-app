/**
 * errorUtils.js
 *
 * Translates raw Supabase / PostgreSQL / network errors into
 * user-friendly Spanish strings.
 *
 * Usage:
 *   import { parseSupabaseError } from "../utils/errorUtils";
 *
 *   } catch (err) {
 *     addToast(parseSupabaseError(err));
 *   }
 */

// PostgreSQL SQLSTATE codes that Supabase surfaces in error.code
const PG = {
  uniqueViolation:       "23505",
  foreignKeyViolation:   "23503",
  notNullViolation:      "23502",
  checkViolation:        "23514",
  insufficientPrivilege: "42501",
  undefinedFunction:     "42883",
  undefinedTable:        "42P01",
  undefinedColumn:       "42703",
};

// Supabase Auth error codes (error.code from @supabase/supabase-js)
const AUTH = {
  invalidJwt:            "invalid_jwt",
  jwtExpired:            "jwt_expired",
  sessionNotFound:       "session_not_found",
  noSession:             "no_session",
  notAuthenticated:      "not_authenticated",
  unauthorized:          "unauthorized",
};

/**
 * Returns a user-friendly Spanish message for the given error.
 *
 * Priority order:
 *   1. Network / offline errors
 *   2. Auth / session errors
 *   3. Permission errors
 *   4. Conflict / duplicate errors
 *   5. Custom messages already thrown by our service layer
 *   6. Generic fallback
 *
 * @param {unknown} error - any thrown value
 * @returns {string}
 */
export function parseSupabaseError(error) {
  if (!error) return "Algo salió mal, intenta de nuevo.";

  const msg    = String(error?.message ?? "").toLowerCase();
  const code   = String(error?.code    ?? "");
  const status = Number(error?.status  ?? 0);
  const hint   = String(error?.hint    ?? "").toLowerCase();

  // ── 1. Network / offline ────────────────────────────────────
  if (
    msg.includes("failed to fetch") ||
    msg.includes("fetch failed")    ||
    msg.includes("networkerror")    ||
    msg.includes("network error")   ||
    msg.includes("load failed")     ||
    code === "NETWORK_ERROR"        ||
    status === 0
  ) {
    return "Sin conexión. Verifica tu internet e intenta de nuevo.";
  }

  // ── 2. Auth / session expired ───────────────────────────────
  if (
    status === 401                        ||
    Object.values(AUTH).includes(code)   ||
    msg.includes("jwt")                  ||
    msg.includes("not authenticated")    ||
    msg.includes("session")              ||
    msg.includes("token")
  ) {
    return "Tu sesión expiró. Inicia sesión de nuevo.";
  }

  // ── 3. Permission / RLS ─────────────────────────────────────
  if (
    status === 403                             ||
    code   === PG.insufficientPrivilege        ||
    msg.includes("permission denied")          ||
    msg.includes("violates row-level security")||
    msg.includes("new row violates")           ||
    hint.includes("row-level security")
  ) {
    return "No tienes permiso para realizar esta acción.";
  }

  // ── 4. Duplicate / conflict ─────────────────────────────────
  if (code === PG.uniqueViolation || status === 409) {
    return "Este registro ya existe.";
  }

  // ── 5. Not found ────────────────────────────────────────────
  if (status === 404) {
    return "El recurso solicitado no existe.";
  }

  // ── 6. Service-layer messages (thrown by our own services) ──
  // Our services throw `new Error("Mensaje legible en español/inglés")`.
  // If the message doesn't look like an internal Postgres/Supabase
  // message, return it as-is.
  if (error instanceof Error && error.message) {
    const raw = error.message;
    const looksInternal =
      raw.toLowerCase().includes("supabase") ||
      raw.toLowerCase().includes("postgres") ||
      raw.toLowerCase().includes("pgrst")    ||
      /^[0-9A-Z]{5}:/.test(raw);             // e.g. "42P01: ..."

    if (!looksInternal) return raw;
  }

  // ── 7. Generic fallback ─────────────────────────────────────
  return "Algo salió mal, intenta de nuevo.";
}

/**
 * Convenience: returns true for errors the user can recover from
 * by retrying (network, transient server errors).
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export function isRetryable(error) {
  if (!error) return false;
  const msg    = String(error?.message ?? "").toLowerCase();
  const status = Number(error?.status  ?? 0);

  return (
    status === 0   ||
    status >= 500  ||
    msg.includes("failed to fetch") ||
    msg.includes("network")
  );
}
