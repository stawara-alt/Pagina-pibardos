-- =====================================================================
-- BORRA TODOS LOS DATOS (personas, eventos, respuestas, asistencias).
-- Las tablas y la configuración quedan. Después de correrlo, al abrir la
-- app te va a pedir crear la cuenta de admin otra vez.
-- =====================================================================
truncate audit_log, attendance, rsvp_history, invitations, event_birthdays, events, users restart identity cascade;
