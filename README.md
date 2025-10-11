# PuntoRED — Pagos Referenciados (Frontend + PHP BFF)

App web para **crear, consultar, cancelar y reportear** referencias de pago contra la **API SANDBOX de Puntored**, con backend intermedio (BFF) en **PHP** que gestiona el **JWT** del proveedor y expone *endpoints* seguros al frontend.

> **Estado**: listo para producción.  
> **Extras**: cancelación **masiva**, **export CSV**, **prefetch/refresh** de detalle, **tendencia de pagos**, **PDF de comprobante**.

---

## 1) Arquitectura

```
[React App] — RTK Query —► [/api/endpoints/*.php] — cURL —► [Puntored API SANDBOX]
                                    ▲                           │
                            cache JWT (~24h)                    │
                                    └──── Authorization: Bearer <token> ───┘
```

- **Frontend**: React + Redux Toolkit + RTK Query (cache inteligente, reintentos y refetch).
- **BFF (PHP)**: recibe solicitudes del frontend, **autentica** contra Puntored (`/authenticate`), **cachea el JWT**, y proxifica a:
  - `POST /payment` (crear referencia)
  - `POST /payment/search` (buscar)
  - `GET /payment/{reference}/{paymentId}` (detalle)
  - `PUT /payment/cancel` (cancelar)

El BFF **oculta credenciales** y evita CORS con el proveedor.

---

## 2) Requisitos

- **Node.js** 18+ (frontend)
- **PHP** 7.4+ con **cURL** y **OpenSSL**
- **HTTPS** para sitio, endpoints y (opcional) el **callback**
- Hosting con salida a internet (para llegar al SANDBOX de Puntored)

---

## 3) Instalación y configuración

### 3.1. Backend (PHP – BFF)

Estructura sugerida en hosting:

```
public_html/
  api/
    endpoints/
      proxy_create_payment.php
      proxy_search_payments.php
      proxy_get_payment.php
      proxy_cancel_payment.php
  ... (sitio frontend compilado)
```

1) **Configurar credenciales** en `api/config.php`:

```php
<?php
return [
  'api' => [
    'base'            => 'https://sandbox-v1.portalventas.net/v1', // Base SANDBOX Puntored
    'username'        => '<USUARIO_SANDBOX>',
    'password'        => '<PASSWORD_SANDBOX>',
    'connectTimeout'  => 10,
    'timeout'         => 30,
  ],
  'cache' => [
    'token_path' => sys_get_temp_dir().'/puntored.jwt.json',
    'ttl_secs'   => 23*60*60, // ~23h
  ],
];
```

> **Seguridad**: coloca `config.php` fuera de `public_html` o protégelo con `.htaccess` (deny).

2) **Callback de pago** (opcional, para pruebas end-to-end):

```php
// public_html/puntored/callback/index.php
<?php
file_put_contents('/tmp/puntored_callback.log', date('c').' '.file_get_contents('php://input').PHP_EOL, FILE_APPEND);
header('Content-Type: application/json');
echo json_encode(['acknowledgeId' => uniqid('ack_')]);
```

### 3.2. Frontend (React)

1) Instalar dependencias:

```bash
npm i
# Gráficas
npm i recharts chart.js
# PDF
npm i jspdf
```

2) Variables opcionales (`.env` en la raíz del frontend):

```
VITE_PHP_API_BASE=/api/endpoints           # ruta pública de los proxies PHP
VITE_CALLBACK_URL=https://tu-dominio.com/puntored/callback
```

3) Ejecutar:

```bash
# desarrollo
npm run dev

# build producción (salida a /dist)
npm run build
```

4) **Despliegue**: sube `/dist` a tu hosting (misma raíz donde existe `/api` de PHP).

---

## 4) Funcionalidad (reglas exactas del proveedor)

### 4.1 Crear referencia

- Validaciones UI y servidor (formato y longitudes).
- `dueDate` **formato requerido**: `YYYY-MM-DD HH:mm:ss` y **no en pasado**.
- Éxito → `reference` (30 chars) + **copiar** + PDF inmediato.

**Proxy:** `api/endpoints/proxy_create_payment.php`  
**Proveedor:** `POST /payment`

### 4.2 Buscar referencias

**Obligatorio**: `status` ∈ {`"01"`, `"02"`, `"03"`, `"04"`}

**Rangos (mínimo uno pareado):**
- Estados **02 (Pagado)**: usar `startPaymentDate` y `endPaymentDate`.
- Estados **01/03/04**: usar `startCreationDate` y `endCreationDate`.

Paginación **0-based**: `page`, `paginate` (10/50/100).  
Filtros locales extra: búsqueda por **referencia/descr.** y **monto min/máx**.

**Proxy:** `api/endpoints/proxy_search_payments.php`  
**Proveedor:** `POST /payment/search`

### 4.3 Detalle

**Path params** requeridos: `{reference}/{paymentId}`.  
Si `status="02"`: mostrar `authorizationNumber` y `paymentDate`.

**Proxy:** `api/endpoints/proxy_get_payment.php`  
**Proveedor:** `GET /payment/{reference}/{paymentId}`

### 4.4 Cancelación

- Solo permitido si la referencia está en **`01` (pendiente)**.
- Cuerpo **exacto** (el BFF acepta `reference` y `updateDescription`; el `status=03` lo fuerza internamente si aplica):
  ```json
  { "reference": "<REF>", "updateDescription": "motivo" }
  ```
- Códigos esperados del proveedor:
  - **202** Payment canceled successfully
  - **404** Payment not found
  - **409** Payment previously cancelled
  - **400** Reference is not valid

**Proxy:** `api/endpoints/proxy_cancel_payment.php`  
**Proveedor:** `PUT /payment/cancel`

### 4.5 PDF de comprobante

Se genera cliente con **jsPDF** a partir de los datos de detalle/búsqueda (sin inventar campos).  
Archivo: `src/utils/pdf.ts`.

---

## 5) UI principal

### 5.1 Crear

- Form con validaciones y vista de acuse.
- Mensajes de error del servidor **mapeados** a campos.

### 5.2 Buscar

- Filtros según reglas (status + rango correcto).
- Paginación, búsqueda local, min/máx.
- **Acciones por fila**: Detalle, PDF, Cancelar (deshabilitado si no procede).
- **Cancelación masiva**: selección por check, **modal** de confirmación, ejecución en **lotes** con progreso, resumen final.
- **Export CSV**: datos visibles (con filtros locales aplicados).

### 5.3 Dashboard

- **KPIs** (creadas, pagadas, canceladas, vencidas) por rango elegido.
- **Distribución por estado** (barra).
- **Tendencia de pagos** (área por `paymentDate`) con **Recharts**.
- Controles de rango: picker + presets (“Últimos 7/30”, “Este mes”, “Este año”).

---

## 6) Autenticación en app

La app usa un **login de demostración** (no del proveedor):  
- Usuario: `emmanuel`  
- Contraseña: `12345`

Al autenticar, se guarda un **token de sesión de app** en `localStorage/sessionStorage` con expiración de **8 horas** (configurable).  
*El JWT real contra Puntored lo maneja el BFF en PHP y nunca se expone al cliente.*

Archivos:  
- `src/features/auth/auth.slice.ts` (persistencia y expiración)  
- `src/pages/Login.tsx` (UI)

---

## 7) Endpoints PHP (BFF)

- `proxy_create_payment.php` → `POST /payment`
- `proxy_search_payments.php` → `POST /payment/search`
- `proxy_get_payment.php` → `GET /payment/{reference}/{paymentId}`
- `proxy_cancel_payment.php` → `PUT /payment/cancel`

**auth.php**: obtiene y cachea el **JWT** (`/authenticate`), maneja expiración y lo inyecta en `Authorization: Bearer`.

**Errores**: los proxies **propagan** el código del proveedor (4xx/5xx) y anidan datos de depuración (`stage`, `raw`, `curlError`) para facilitar diagnóstico en UI.

---

## 8) Pruebas rápidas (cURL / PowerShell)

Reemplaza dominio/RANGOS y referencias reales.

**Buscar (pendientes por creación):**
```bash
curl -sS -X POST \
  -H "Content-Type: application/json" \
  -d '{"status":"01","page":0,"paginate":10,
       "startCreationDate":"2025-10-01 00:00:00",
       "endCreationDate":"2025-10-31 23:59:59"}' \
  https://tu-dominio.com/api/endpoints/proxy_search_payments.php
```

**Buscar (pagadas por pago):**
```bash
curl -sS -X POST \
  -H "Content-Type: application/json" \
  -d '{"status":"02","page":0,"paginate":10,
       "startPaymentDate":"2025-10-01 00:00:00",
       "endPaymentDate":"2025-10-31 23:59:59"}' \
  https://tu-dominio.com/api/endpoints/proxy_search_payments.php
```

**Detalle:**
```bash
curl -sS -X POST \
  -H "Content-Type: application/json" \
  -d '{"reference":"<REF>","paymentId":"<ID>"}' \
  https://tu-dominio.com/api/endpoints/proxy_get_payment.php
```

**Cancelar (pendiente `01`):**
```bash
curl -sS -X POST \
  -H "Content-Type: application/json" \
  -d '{"reference":"<REF>","updateDescription":"Cancelación de prueba"}' \
  https://tu-dominio.com/api/endpoints/proxy_cancel_payment.php
```

---

## 9) Estructura relevante

```
src/
  api/
    paymentsApi.ts            # RTK Query de frontend (consulta y mutaciones)
  assets/custom-bg/           # fondos visuales
  components/
    charts/StatusBarChart.tsx # barra por estado (Chart.js)
  features/
    auth/auth.slice.ts        # sesión app (token simulado + expiración)
    payments/CreateRef.tsx    # crear referencia
    payments/Search.tsx       # listado + filtros + masivo + PDF
  pages/
    Dashboard.tsx             # KPIs + distribución + tendencia (recharts)
    Login.tsx
  utils/
    pdf.ts                    # jsPDF para comprobante
    exporters.ts              # CSV (y opcional XLSX si se agrega 'xlsx')
    date.ts                   # utilidades de fecha
api/
  endpoints/
    proxy_create_payment.php
    proxy_search_payments.php
    proxy_get_payment.php
    proxy_cancel_payment.php
  auth.php                    # autenticación y cache de JWT
  config.php                  # credenciales + timeouts
```

---

## 10) Seguridad y operación

- Sitio y BFF **siempre** en **HTTPS**.
- `config.php` **no público** (deny u out-of-webroot).
- **No** loggear tokens/PII; usa archivos de log con permisos mínimos.
- cURL con *timeouts*; reintentos sólo en **idempotentes**.
- Callback: si persistes eventos, hazlo **idempotente** (dedup por `ack` o `reference|paymentId|status`).

---

## 11) Troubleshooting

- **400 Invalid request / dateRange** → Falta **rango pareado** (creación o pago según estado).
- **404 Payment not found** → referencia inexistente o fuera del rango.
- **409 previously cancelled** → la referencia ya fue cancelada.
- **Method not supported** → verbo equivocado (usa `PUT` para cancel).
- **CORS** → no aplica cliente⇄BFF (misma origin); el BFF hace server-to-server al proveedor.
- **Recharts/Chart.js no encontrados** → instala con `npm i recharts chart.js` y rehace build.

---

## 12) Checklist de salida

- [ ] HTTPS activo.
- [ ] `config.php` protegido.
- [ ] JWT cacheado y renovación OK (`auth.php`).
- [ ] `npm run build` desplegado.
- [ ] Endpoints `/api/endpoints/*` accesibles.
- [ ] Smoke tests correctos (crear, buscar, detalle, cancelar).
- [ ] Callback probado (si se usa).

---

## 13) Licencia

Uso exclusivo para evaluación técnica y proyectos internos de demostración.