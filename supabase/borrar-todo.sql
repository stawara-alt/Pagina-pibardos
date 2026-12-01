-- =====================================================================
-- BORRA TODOS LOS DATOS DE TODOS LOS GRUPOS (grupos, personas, eventos,
-- respuestas, asistencias, gastos y pagos). Las tablas quedan. Después de correrlo, hay que
-- crear el grupo de nuevo desde la app ("Crear un grupo").
-- =====================================================================
truncate pagos, gasto_partes, gastos, audit_log, attendance, rsvp_history, invitations, event_birthdays, events, users, grupos restart identity cascade;
