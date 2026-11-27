
# Diagrama entidad-relación

## Sistema de gestión de órdenes de compra — DASA

El siguiente diagrama representa las entidades principales de la aplicación y sus relaciones.

```mermaid
erDiagram
    User {
        string id PK
        string authId UK
        string name
        string email UK
        UserRole role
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
        OrderStatus status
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
        ApprovalDecision decision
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
        AuditAction action
        string entity
        string entityId
        json oldValues
        json newValues
        string userId FK
        datetime createdAt
    }

    Department o|--o{ User : belongs_to
    Department ||--o{ PurchaseOrder : contains
    Supplier ||--o{ PurchaseOrder : supplies
    User ||--o{ PurchaseOrder : creates
    PurchaseOrder ||--o{ PurchaseOrderItem : contains
    PurchaseOrder ||--o{ Approval : requires
    User ||--o{ Approval : reviews
    User ||--o{ AuditLog : performs
```

## Reglas principales

- Los usuarios tienen roles INTERNAL o EXTERNAL.
- Los usuarios externos solamente pueden consultar sus propias órdenes.
- Cada orden pertenece a un departamento y proveedor.
- Una orden contiene uno o más detalles de compra según las reglas de negocio.
- Las aprobaciones registran el nivel, aprobador, decisión y fechas.
- Las operaciones críticas se registran en AuditLog.
- Los importes monetarios utilizan el tipo Decimal.
- La autorización y las transiciones de estado se validan en el servidor.
