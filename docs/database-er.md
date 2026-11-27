
# Diagrama entidad-relación — DASA

## Sistema de gestión de órdenes de compra

El sistema utiliza PostgreSQL mediante Supabase y Prisma ORM.

## Diagrama ER

```mermaid
erDiagram
    Department ||--o{ User : pertenece
    Department ||--o{ PurchaseOrder : solicita
    Supplier ||--o{ PurchaseOrder : suministra
    User ||--o{ PurchaseOrder : crea
    User ||--o{ Approval : decide
    User ||--o{ AuditLog : realiza
    PurchaseOrder ||--|{ PurchaseOrderItem : contiene
    PurchaseOrder ||--o{ Approval : requiere

    User {
        string id PK
        string authId UK
        string name
        string email UK
        enum role
        decimal approvalLimit
        boolean active
        string departmentId FK
        datetime createdAt
        datetime updatedAt
    }

    Department {
        string id PK
        string name UK
        boolean active
        datetime createdAt
    }

    Supplier {
        string id PK
        string name
        string taxId UK
        string email
        string phone
        boolean active
        datetime createdAt
        datetime updatedAt
    }

    PurchaseOrder {
        string id PK
        string orderNumber UK
        string description
        enum status
        string currency
        decimal total
        string creatorId FK
        string departmentId FK
        string supplierId FK
        datetime submittedAt
        datetime approvedAt
        datetime rejectedAt
        datetime closedAt
        datetime cancelledAt
        datetime createdAt
        datetime updatedAt
    }

    PurchaseOrderItem {
        string id PK
        string description
        decimal quantity
        decimal unitPrice
        decimal subtotal
        string orderId FK
        datetime createdAt
    }

    Approval {
        string id PK
        enum decision
        string orderId FK
        string approverId FK
        int level
        string reason
        datetime assignedAt
        datetime decidedAt
        datetime dueAt
    }

    AuditLog {
        string id PK
        enum action
        string entity
        string entityId
        json oldValues
        json newValues
        string userId FK
        datetime createdAt
    }
```

## Relaciones principales

- Un departamento puede tener múltiples usuarios y órdenes.
- Un proveedor puede suministrar múltiples órdenes.
- Un usuario puede crear múltiples órdenes.
- Una orden contiene uno o varios detalles.
- Una orden puede tener múltiples aprobaciones.
- Un usuario interno puede ser responsable de múltiples aprobaciones.
- Las operaciones críticas quedan registradas en AuditLog.

## Enumeraciones

**UserRole:** INTERNAL, EXTERNAL.

**OrderStatus:** DRAFT, PENDING_APPROVAL, APPROVED, REJECTED, CLOSED, CANCELLED.

**ApprovalDecision:** PENDING, APPROVED, REJECTED.

**AuditAction:** CREATE, UPDATE, DELETE.

## Reglas de integridad

- El correo y el identificador de autenticación de cada usuario son únicos.
- El número de orden es único.
- Cada orden tiene un creador, proveedor y departamento.
- Cada aprobación pertenece a una orden y a un aprobador.
- La combinación de orden y nivel de aprobación es única.
- Los detalles de una orden se eliminan en cascada cuando se elimina su orden.
- AuditLog conserva los identificadores de las entidades afectadas sin una relación de clave foránea directa con ellas.
```
