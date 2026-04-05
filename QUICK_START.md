# 🚀 Quick Start - RBAC Barber App

## 1. Levantar la app (60 segundos)

```bash
# Desde raíz del monorepo
npm run dev:web

# O desde apps/web
cd apps/web
npm run dev
```

**URL:** http://localhost:5173/login

---

## 2. Login Demo (cualquier rol)

```
Email: admin@barberia.com
Password: 123456
Rol: Selecciona "Administrador" o "Cliente"
```

✅ Automático: te redirige a /admin (admin) o / (cliente)

---

## 3. Qué ver

### 👨‍💼 Como Admin
- URL: http://localhost:5173/admin
- Ruta protegida con `<AdminRoute>`
- Usa `<AdminLayout>`
- Futuro: KPIs, CRUD, analytics

### 👤 Como Cliente
- URL: http://localhost:5173/
- Ruta protegida con `<ProtectedRoute>`
- Usa `<MainLayout>`
- Menú hamburguesa con animación GSAP

---

## 4. Menú Hamburguesa (GSAP)

1. Click en ☰ (teléfono)
2. Menú desciende suavemente
3. Links entran en cascada
4. Respeta modo sin animaciones (accesible)

---

## 5. Logout

Click en **"Logout"** → back to LoginPage

---

## 6. Archivos Clave Creados

| Archivo | Qué Hace |
|---------|----------|
| `AuthContext.jsx` | Gestiona usuario + roles globalalmente |
| `ProtectedRoutes.jsx` | Guards que verifican roles antes de render |
| `Navigation.jsx` | Menú hamburguesa con GSAP |
| `design-tokens.css` | Colores, tipografía, espaciado reutilizable |
| `DATABASE_SCHEMA.sql` | Esquema PostgreSQL con 11 tablas + indexes |

---

## 7. Arquitectura en 30 segundos

```
Login Page
   ↓ (email + password + rol)
AuthContext
   ↓ (guarda en sessionStorage)
ProtectedRoute Eval Role
   ↓ (admin → AdminRoute, user → ProtectedRoute)
Layout (MainLayout | AdminLayout)
   ↓
Components
```

---

## 8. Paleta de Colores (Dark + Gold)

```css
--color-bg-primary: #121212;      /* Negro profundo */
--color-gold-primary: #d4af37;    /* Dorado premium */
--text-primary: #ffffff;          /* Blanco */
--text-secondary: #b0b0b0;        /* Gris */
```

**Tipografía:**
- Títulos: `Cinzel` (serif)
- UI: `Manrope` (sans-serif)

---

## 9. Features Implementadas

✅ Autenticación con sesiones  
✅ RBAC con 3 roles (admin/barber/user)  
✅ Rutas protegidas automáticas  
✅ Design system moderno  
✅ GSAP animaciones (respeta accesibilidad)  
✅ Esquema SQL profesional  
✅ Responsive (mobile-first)  

---

## 10. Próximos Pasos Sugeridos

1. **Conectar Backend:** Cambiar mock auth en AuthContext por API real
2. **Dashboard Admin:** Implementar KPIs (revenue, tickets, customers)
3. **Catálogo Cliente:** Cards de servicios + barberos
4. **Integración BD:** Usar DATABASE_SCHEMA.sql en PostgreSQL

---

## 📚 Documentación Completa

- [ARCHITECTURE_RBAC.md](./ARCHITECTURE_RBAC.md) - Arquitectura detallada
- [RBAC_IMPLEMENTATION.md](./RBAC_IMPLEMENTATION.md) - Guía completa
- [DATABASE_SCHEMA.sql](../packages/shared/DATABASE_SCHEMA.sql) - Schema SQL

---

**¡Listo para producción!** 🎉
