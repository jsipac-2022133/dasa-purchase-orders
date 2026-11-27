
# DASA — Sistema de Gestión de Órdenes de Compra

Aplicación web desarrollada como prueba técnica para la posición de Programador en DASA.

Permite gestionar órdenes de compra, controlar su proceso de aprobación, registrar operaciones críticas y consultar reportes según los permisos de cada usuario.

## Enlaces del proyecto

- **Aplicación publicada:** https://dasa-purchase-orders.vercel.app
- **Repositorio GitHub:** https://github.com/jsipac-2022133/dasa-purchase-orders
- **Diagrama entidad-relación:** [Ver diagrama ER](docs/database-er.md)

## Tecnologías utilizadas

| Tecnología | Uso |
|---|---|
| Next.js 16 | Framework web y operaciones del servidor |
| React | Interfaz de usuario |
| TypeScript | Tipado estático |
| Tailwind CSS | Estilos y diseño adaptable |
| PostgreSQL | Base de datos relacional |
| Supabase | PostgreSQL y autenticación |
| Prisma ORM 7 | Acceso a datos y migraciones |
| Zod | Validación de datos |
| React Hook Form | Gestión de formularios |
| pdf-lib | Generación de reportes PDF |
| Vercel | Despliegue de producción |

## Funcionalidades

### Autenticación y autorización

- Inicio y cierre de sesión mediante Supabase Auth.
- Roles `INTERNAL` y `EXTERNAL`.
- Protección de páginas mediante autenticación del servidor.
- Restricción de órdenes por propietario para usuarios externos.
- Acceso administrativo a reportes y aprobaciones según el rol.

### Gestión de órdenes de compra

- Crear órdenes con proveedor, departamento y productos o servicios.
- Calcular subtotales e importe total.
- Consultar listado y detalle de órdenes.
- Editar y eliminar órdenes en borrador según permisos.
- Enviar órdenes a aprobación.
- Cerrar órdenes aprobadas.
- Cancelar órdenes en borrador.

### Estados de una orden

- `DRAFT`: borrador.
- `PENDING_APPROVAL`: pendiente de aprobación.
- `APPROVED`: aprobada.
- `REJECTED`: rechazada.
- `CLOSED`: cerrada.
- `CANCELLED`: cancelada.

### Aprobaciones

- Asignación de aprobadores internos activos.
- Límites individuales de aprobación.
- Segunda aprobación cuando el importe supera el límite del primer aprobador.
- Registro de aprobaciones y rechazos.
- Motivo obligatorio de rechazo.
- Historial de decisiones por orden.

### Auditoría

Las operaciones críticas se registran en `AuditLog`, incluyendo:

- Usuario responsable.
- Fecha y hora.
- Tipo de operación.
- Entidad afectada.
- Valores anteriores y nuevos cuando corresponda.

### Reportes

El sistema incluye módulos para consultar:

1. Órdenes por estado.
2. Órdenes rechazadas.
3. Tiempos de respuesta de los aprobadores.
4. Aprobaciones pendientes vencidas.
5. Gasto por departamento.
6. Gasto por proveedor.
7. Historial propio de órdenes.

Los reportes están sujetos a las restricciones de acceso del usuario.

La generación PDF se realiza desde el servidor con `pdf-lib`.

## Modelo de datos

La aplicación utiliza siete entidades principales:

- `User`
- `Department`
- `Supplier`
- `PurchaseOrder`
- `PurchaseOrderItem`
- `Approval`
- `AuditLog`

El modelo completo se encuentra en:

[Diagrama entidad-relación](docs/database-er.md)

El esquema de Prisma está disponible en `prisma/schema.prisma`.

## Instalación local

### Requisitos

- Node.js compatible con Next.js 16.
- npm.
- PostgreSQL.
- Proyecto de Supabase configurado.

### Clonar el repositorio

```bash
git clone https://github.com/jsipac-2022133/dasa-purchase-orders.git
cd dasa-purchase-orders
```

### Instalar dependencias

```bash
npm install
```

### Variables de entorno

Crear un archivo `.env` en la raíz del proyecto:

```env
DATABASE_URL="postgresql://USUARIO:CONTRASENA@HOST:5432/postgres?sslmode=require"

NEXT_PUBLIC_SUPABASE_URL="https://TU-PROYECTO.supabase.co"

NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="TU_CLAVE_PUBLICA"
```

Los valores deben obtenerse del proyecto Supabase correspondiente.

**No subir `.env` al repositorio.**

### Generar Prisma Client

```bash
npx prisma generate
```

### Aplicar migraciones

Para una base de datos nueva:

```bash
npx prisma migrate deploy
```

### Iniciar el servidor

```bash
npm run dev
```

Abrir:

http://localhost:3000

### Verificar compilación

```bash
npm run build
```

El comando de compilación genera Prisma Client antes de construir la aplicación Next.js.

## Estructura principal

```text
prisma/
  migrations/
  schema.prisma

src/
  app/
    api/
      reports/
        pdf/
    dashboard/
      approvals/
      my-reports/
      orders/
      reports/
    login/

  components/
    approvals/
    orders/
    reports/

  lib/
    reports/
    supabase/
    validations/

docs/
  database-er.md
```

## Seguridad

- Autenticación mediante Supabase Auth.
- Comprobación de identidad desde el servidor.
- Autorización basada en roles.
- Restricción de acceso a órdenes propias para usuarios externos.
- Validación de entradas con Zod.
- Transacciones para operaciones críticas.
- Variables sensibles almacenadas en el entorno del servidor.
- Registro de auditoría para operaciones relevantes.

## Despliegue

La aplicación está configurada para Vercel.

El proceso de despliegue utiliza:

```bash
npm run build
```

Que ejecuta:

```bash
prisma generate && next build
```

Las variables de entorno necesarias deben configurarse en Vercel antes de publicar.

## Consideraciones y limitaciones

- Los límites de aprobación se comparan con el importe de la orden. Para utilizar varias monedas en un proceso de aprobación real se necesita una política de conversión o límites por moneda.
- El vencimiento de las aprobaciones utiliza un plazo provisional de 48 horas.
- Los importes de diferentes monedas se presentan por separado en los reportes.
- Las funciones de filtros deben verificarse junto con las consultas del servidor y las exportaciones PDF.
- La autenticación corporativa mediante un proveedor SSO no está integrada; se utiliza Supabase Auth.
- El sistema requiere pruebas funcionales y de concurrencia antes de utilizarse en un entorno empresarial real.

## Autor

Proyecto desarrollado como prueba técnica de programación para DASA.

Fecha: noviembre de 2026.
