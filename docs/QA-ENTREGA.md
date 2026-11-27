# DASA - Plan de pruebas y entrega

Fecha: 27 de noviembre de 2026. Estado: **pendiente de ejecutar y registrar resultados**.

## Entregables

- Aplicación: https://dasa-purchase-orders.vercel.app
- Repositorio: https://github.com/jsipac-2022133/dasa-purchase-orders
- Diagrama ER: `docs/database-er.md`
- Esquema y migraciones: `prisma/schema.prisma`, `prisma/migrations/`

## Antes de entregar

- [ ] `npm run build` termina sin errores.
- [ ] `git status --short` no muestra cambios inesperados.
- [ ] Último commit de `main` desplegado como **Ready** en Vercel.
- [ ] El enlace público muestra login, permite entrar y salir.
- [ ] README y diagrama ER se visualizan en GitHub.
- [ ] No se han incluido `.env`, claves privadas ni contraseñas en Git o en el ZIP de entrega.

## Matriz funcional (registrar PASS / FAIL / NO PROBADO)

| Caso | Acción | Resultado esperado | Resultado |
|---|---|---|---|
| A01 | Acceder a dashboard sin sesión | Redirección a login / acceso denegado | NO PROBADO |
| A02 | Login interno y externo | Cada rol ve las opciones permitidas | NO PROBADO |
| O01 | Crear orden con 2 × Q 2,000 | Borrador por Q 4,000 y auditoría CREATE | NO PROBADO |
| O02 | Editar precio a Q 2,500 | Total Q 5,000 y auditoría UPDATE | NO PROBADO |
| O03 | Cantidad cero / descripción vacía | Validación y sin orden nueva | NO PROBADO |
| O04 | Cancelar borrador | Estado CANCELLED y auditoría UPDATE | NO PROBADO |
| O05 | Cerrar orden aprobada | Estado CLOSED y auditoría UPDATE | NO PROBADO |
| P01 | Enviar borrador a aprobación | PENDING_APPROVAL y asignación a interno distinto del creador | NO PROBADO |
| P02 | Aprobar dentro del límite | APPROVED | NO PROBADO |
| P03 | Aprobar sobre límite | Solicita segunda aprobación a otro interno con límite suficiente | NO PROBADO |
| P04 | Rechazar con motivo | REJECTED, motivo y auditoría | NO PROBADO |
| S01 | Externo intenta abrir orden ajena por URL | No revela información | NO PROBADO |
| S02 | Externo intenta abrir reportes administrativos | Acceso denegado | NO PROBADO |
| S03 | Externo intenta descargar PDF administrativo | HTTP 403 | NO PROBADO |
| R01 | Órdenes por estado: período, creador, departamento | Conteo e importes correctos | NO PROBADO |
| R02 | Rechazadas: período, aprobador, creador | Resultados correctos | NO PROBADO |
| R03 | Tiempo de aprobación: período, aprobador | Promedio y máximo correctos | NO PROBADO |
| R04 | Vencidas: aprobador | Solo pendientes vencidas | NO PROBADO |
| R05 | Gasto por departamento: período, departamento | Solo aprobadas/cerradas, monedas separadas | NO PROBADO |
| R06 | Gasto por proveedor: período, proveedor | Solo cerradas, monedas separadas | NO PROBADO |
| R07 | Historial externo: período, estado | Solo órdenes propias | NO PROBADO |
| PDF | Descargar cada reporte con filtros | PDF abre y coincide con consulta; sin caché obsoleta | NO PROBADO |

## Observaciones / límites conocidos

- Confirmar política de conversión GTQ/USD para límites de aprobación: no comparar monedas diferentes como si fueran equivalentes.
- Verificar que existan las cuatro cuentas internas y dos externas requeridas.
- Confirmar si la autenticación corporativa exige SSO; Supabase Auth por sí solo no demuestra integración con un proveedor corporativo.
- Registrar aquí cualquier caso que falle; no declarar cumplimiento del 100 % sin ejecutarlos.

## Evidencias recomendadas

Capturas sin contraseñas ni tokens: Vercel Ready, login, detalle de orden, aprobaciones nivel 1 y 2, reportes filtrados y PDF descargado. Anotar número de orden de prueba y resultado en la tabla.
