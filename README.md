# barber-app

Estructura base de un monorepo para una barberia con una aplicacion principal:

- Web: panel de administracion para el barbero

## Estructura de carpetas

### apps/
Contiene las aplicaciones ejecutables del sistema.

#### apps/web/
Panel de administracion para el negocio.

- src/components/ui/: componentes reutilizables de interfaz (botones, modales, inputs).
- src/components/citas/: componentes relacionados con citas (tarjetas, calendario, estado).
- src/components/clientes/: componentes para gestion e historial de clientes.
- src/components/barberos/: componentes para equipo y horarios de barberos.
- src/pages/: vistas principales del panel.
  - Dashboard.jsx: resumen del dia (citas, ingresos).
  - Citas.jsx: gestion de todas las citas.
  - Clientes.jsx: lista de clientes frecuentes.
  - Barberos.jsx: gestion del equipo y sus horarios.
  - Servicios.jsx: catalogo de servicios y precios.
  - Reportes.jsx: reportes de ingresos por periodos.
- src/services/: capa para llamadas a datos/API.
  - citasService.js: operaciones de citas (obtener, crear, cancelar).
  - clientesService.js: operaciones de clientes.
  - barberosService.js: operaciones de barberos.
  - serviciosService.js: operaciones de servicios.
- src/hooks/: hooks personalizados para logica reutilizable.
  - useCitas.js
  - useClientes.js

### packages/
Contiene codigo compartido entre web y la configuracion del proyecto.

#### packages/shared/
Libreria comun para utilidades, constantes y acceso a base de datos.

- supabase.js: configuracion centralizada de Supabase.
- utils/formatearFecha.js: util para mostrar fechas en formato legible.
- utils/calcularDuracion.js: calcula tiempo total por servicios seleccionados.
- constants/servicios.js: lista base de servicios y precios.
- constants/horarios.js: horario de apertura y cierre.

## Archivos raiz

- .env: variables sensibles (credenciales, URLs, keys). No debe subirse a GitHub.
- .gitignore: exclusiones de control de versiones.
- package.json: configuracion base del monorepo y workspaces.

## Configuracion de Supabase

En `.env` se agregaron variables para usar el mismo proyecto en web:

- `SUPABASE_URL` y `SUPABASE_ANON_KEY`
- `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`

`packages/shared/supabase.js` usa estas variables para crear un cliente unico de Supabase.

## Scripts de arranque

Desde la raiz `barber-app`:

- `npm run dev:web`: inicia la app web (Vite).
- `npm run build:web`: genera build de web.

Antes de ejecutar, instala dependencias en la raiz:

`npm install`

## Siguiente paso recomendado

Agregar implementaciones iniciales en servicios, hooks y pantallas para comenzar el desarrollo funcional.
