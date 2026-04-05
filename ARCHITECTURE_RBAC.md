# 🏗️ Arquitectura RBAC - Barberia Premium

## Overview

Estructura de carpetas y componentes separados por rol de usuario (Admin vs Usuario) con rutas protegidas y contexto de autenticación.

## 📁 Estructura de Carpetas

```
src/
├── components/
│   ├── Navigation.jsx           # Menú hamburguesa con GSAP
│   └── Navigation.css
├── context/
│   └── AuthContext.jsx          # Contexto global de autenticación y roles
├── features/
│   ├── admin/                   # Funcionalidades de administrador
│   │   ├── Dashboard.jsx        # KPIs financieros
│   │   ├── CitasAdmin.jsx       # Gestión de citas
│   │   ├── ServiciosAdmin.jsx   # CRUD de servicios
│   │   ├── BarberosAdmin.jsx    # CRUD de barberos
│   │   └── Reportes.jsx         # Analytics y reportes
│   └── user/                    # Funcionalidades de cliente
│       ├── Servicios.jsx        # Catálogo visual
│       ├── Barberos.jsx         # Cards de perfiles
│       ├── Ubicacion.jsx        # Mapas integrados
│       └── MisCitas.jsx         # Mis reservas
├── layouts/
│   ├── MainLayout.jsx           # Layout principal con Navigation
│   └── MainLayout.css
├── routes/
│   ├── ProtectedRoutes.jsx      # Guardias de navegación (ProtectedRoute, AdminRoute, UserRoute)
│   └── AppRoutes.jsx            # Configuración de rutas
├── styles/
│   └── design-tokens.css        # Tokens Dark Mode + Gold
└── pages/
    ├── Login.jsx                # Página de login
    └── NotFound.jsx             # 404
```

## 🔐 Sistema RBAC (Role-Based Access Control)

### Roles

- **admin**: Acceso total al panel de administración
- **barber**: Gestión de citas propias y perfil
- **user**: Cliente que reserva citas

### Permisos Mapeados

| Permission | Admin | Barber | User |
|-----------|-------|--------|------|
| view_dashboard | ✅ | ✅ | ❌ |
| manage_bookings | ✅ | ✅ | ✅ |
| view_bookings | ✅ | ✅ | ✅ |
| manage_services | ✅ | ❌ | ❌ |
| manage_barbers | ✅ | ❌ | ❌ |
| view_analytics | ✅ | ❌ | ❌ |
| manage_users | ✅ | ❌ | ❌ |

## 🎨 Design System

### Color Palette (Dark Mode Premium + Gold)

```css
:root {
  --color-bg-primary: #121212;       /* Negro mate profundo */
  --color-gold-primary: #d4af37;     /* Dorado premium */
  --color-gold-light: #e8d89e;       /* Dorado suave */
  --color-text-primary: #ffffff;     /* Texto blanco */
  --color-text-secondary: #b0b0b0;   /* Gris secundario */
}
```

### Tipografía

- **Títulos**: Cinzel (serif, clásico premium)
- **UI**: Manrope (sans-serif, moderno y limpio)

## 🔄 Flujo de Autenticación

1. **Login Page** → Usuario ingresa email/password
2. **AuthContext.login()** → Valida credenciales y asigna rol
3. **ProtectedRoute/AdminRoute/UserRoute** → Guardias de navegación
4. **MainLayout + Navigation** → Renderiza según rol
5. **Logout** → Limpia contexto y localStorage

## ✨ Características GSAP

### Navigation (Hamburguesa)

- Animación de apertura: `yPercent: -20, autoAlpha: 0` → suave entrada
- Stagger en links: `{ amount: 0.25, from: "start" }` → efecto cascada
- Ease: `power4.out` para acabado premium
- Respeta `prefers-reduced-motion` para accesibilidad

### Dashboard Content (Entrada suave)

- Contenido entra con `autoAlpha: 0 → 1` al cargar
- Transiciones suaves entre vistas
- Animaciones en tarjetas y gráficos

## 🗄️ Base de Datos (PostgreSQL)

### Tablas Principales

- **users**: Almacena usuario, email, contraseña (hash)
- **roles**: Define roles (admin, barber, user)
- **user_roles**: Mapping de usuarios a roles (M:N)
- **permissions**: Define permisos granulares
- **role_permissions**: Mapping de roles a permisos (M:N)
- **appointments**: Citas con customer_id, barber_id, service_id
- **services**: Catálogo de servicios con duración y precio
- **barbers**: Perfil de barberos con user_id y especialización
- **payments**: Registro de pagos por cita
- **reviews**: Reseñas de clientes para barberos
- **daily_analytics**: KPIs agregados por día

### Relaciones Clave

```
users (1) ──→ (M) user_roles ──→ (1) roles
                                    ↓
                           role_permissions ──→ permissions

users (1) ──→ (M) appointments ──← (M) barbers ──→ (M) services
users (1) ──→ (M) appointments ──→ (1) payments
```

## 🚀 Próximos Pasos

1. **Implementar Login Page** con validación
2. **Conectar API Backend** (Node.js + Supabase/PostgreSQL)
3. **Crear Dashboard Admin** con KPIs en tiempo real
4. **Construir Catálogo User** con cards y filtros
5. **Integrar Mapas** para ubicación de barbería
6. **Agregar Notificaciones** (confirmación de citas, recordatorios)
7. **Sistema de Pagos** (Stripe integración)

## 📝 Notas Arquitectónicas

- **Modular Monolith**: Una app unificada con features separadas por rol
- **Single Source of Truth**: AuthContext como único punto de autenticación
- **Protected Routes**: Guardias granulares (ProtectedRoute, AdminRoute, UserRoute)
- **CSS Custom Properties**: Tokens reutilizables en toda la app
- **Performance**: Lazy loading de features por rol, GSAP optimizado con scopes
