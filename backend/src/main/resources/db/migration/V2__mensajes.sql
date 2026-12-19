-- =====================================================================
-- V2__mensajes.sql - Módulo de mensajería alumno↔asesor
-- =====================================================================
BEGIN;

CREATE TABLE servicio.mensajes (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tesis_id        bigint NOT NULL REFERENCES tesis.tesis,
  remitente_id    bigint NOT NULL REFERENCES seguridad.usuarios,
  destinatario_id bigint NOT NULL REFERENCES seguridad.usuarios,
  asunto          varchar(200),
  contenido       text NOT NULL CHECK (length(btrim(contenido)) > 0),
  leido           boolean NOT NULL DEFAULT false,
  leido_en        timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  CHECK (remitente_id <> destinatario_id)
);

-- Índices para las consultas del asesor y del alumno
CREATE INDEX ix_msg_destinatario_no_leidos
  ON servicio.mensajes (destinatario_id, creado_en DESC) WHERE NOT leido;
CREATE INDEX ix_msg_tesis
  ON servicio.mensajes (tesis_id, creado_en DESC);
CREATE INDEX ix_msg_remitente
  ON servicio.mensajes (remitente_id, creado_en DESC);

-- Auditoría (reusa la función existente)
CREATE TRIGGER trg_auditoria AFTER INSERT OR UPDATE OR DELETE
  ON servicio.mensajes FOR EACH ROW
  EXECUTE FUNCTION auditoria.fn_auditar();

-- Inmutable: los mensajes no se borran físicamente (solo se marca leido)
-- (Opcional: descomenta si quieres prohibir DELETE)
-- CREATE TRIGGER trg_msg_inmutable BEFORE DELETE ON servicio.mensajes
--   FOR EACH ROW EXECUTE FUNCTION servicio.fn_inmutable();

-- RLS: cada usuario solo ve sus mensajes (como remitente o destinatario)
ALTER TABLE servicio.mensajes ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_msg_acceso ON servicio.mensajes
  USING (
    destinatario_id = seguridad.usuario_actual()
    OR remitente_id = seguridad.usuario_actual()
    OR EXISTS (
      SELECT 1 FROM seguridad.usuario_roles ur
      JOIN seguridad.roles r ON r.id = ur.rol_id
      WHERE ur.usuario_id = seguridad.usuario_actual() AND ur.activo
        AND r.codigo IN ('SUPERADMIN','ADMIN','COORDINADOR','DIRECTOR')
    )
  );
CREATE POLICY p_msg_insert ON servicio.mensajes FOR INSERT
  WITH CHECK (remitente_id = seguridad.usuario_actual());

-- Permisos para el rol de la app
GRANT SELECT, INSERT, UPDATE ON servicio.mensajes TO sigtesis_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA servicio TO sigtesis_app;

COMMIT;

CREATE TABLE IF NOT EXISTS seguridad.codigos_recuperacion (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id bigint NOT NULL REFERENCES seguridad.usuarios,
    codigo varchar(6) NOT NULL,
    expira_en timestamptz NOT NULL,
    usado boolean NOT NULL DEFAULT false,
    creado_en timestamptz NOT NULL DEFAULT now()
);