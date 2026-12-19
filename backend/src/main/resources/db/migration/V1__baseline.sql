
BEGIN;
SET LOCAL check_function_bodies = off;   -- permite referenciar tablas creadas más abajo

CREATE EXTENSION IF NOT EXISTS pgcrypto  SCHEMA public;
CREATE EXTENSION IF NOT EXISTS citext    SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pg_trgm   SCHEMA public;
CREATE EXTENSION IF NOT EXISTS btree_gist SCHEMA public;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA IF NOT EXISTS institucion;
CREATE SCHEMA IF NOT EXISTS seguridad;
CREATE SCHEMA IF NOT EXISTS academico;
CREATE SCHEMA IF NOT EXISTS tesis;
CREATE SCHEMA IF NOT EXISTS documental;
CREATE SCHEMA IF NOT EXISTS sustentacion;
CREATE SCHEMA IF NOT EXISTS servicio;
CREATE SCHEMA IF NOT EXISTS auditoria;

-- ---------------------------------------------------------------------
-- 1. FUNCIONES BASE
-- ---------------------------------------------------------------------
-- El backend debe ejecutar al inicio de cada transacción:
--   SELECT set_config('app.user_id','<id>',true), set_config('app.ip','<ip>',true);
CREATE FUNCTION seguridad.usuario_actual() RETURNS bigint LANGUAGE sql STABLE AS
$$ SELECT NULLIF(current_setting('app.user_id', true), '')::bigint $$;

CREATE FUNCTION servicio.fn_set_updated_at() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE FUNCTION servicio.fn_inmutable() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION 'Registro histórico inmutable (%.%): no se permite %', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP USING ERRCODE = 'integrity_constraint_violation'; END $$;

-- ---------------------------------------------------------------------
-- 2. INSTITUCIÓN
-- ---------------------------------------------------------------------
CREATE TABLE institucion.universidades (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre text NOT NULL UNIQUE, siglas varchar(20) NOT NULL UNIQUE, ruc varchar(11), activo boolean NOT NULL DEFAULT true);
CREATE TABLE institucion.facultades (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  universidad_id bigint NOT NULL REFERENCES institucion.universidades, nombre text NOT NULL,
  activo boolean NOT NULL DEFAULT true, UNIQUE (universidad_id, nombre));
CREATE TABLE institucion.escuelas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  facultad_id bigint REFERENCES institucion.facultades,          -- opcional según estructura orgánica
  universidad_id bigint NOT NULL REFERENCES institucion.universidades,
  codigo varchar(10) NOT NULL UNIQUE, nombre text NOT NULL UNIQUE, activo boolean NOT NULL DEFAULT true);
CREATE TABLE institucion.periodos_academicos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(10) NOT NULL UNIQUE, fecha_inicio date NOT NULL, fecha_fin date NOT NULL,
  activo boolean NOT NULL DEFAULT false, CHECK (fecha_fin > fecha_inicio));
CREATE UNIQUE INDEX ux_periodo_activo ON institucion.periodos_academicos (activo) WHERE activo;
CREATE TABLE institucion.calendarios (
  fecha date PRIMARY KEY, tipo varchar(20) NOT NULL DEFAULT 'FERIADO' CHECK (tipo IN ('FERIADO','NO_LABORABLE')), descripcion text);

-- RN-018: plazos según calendario institucional
CREATE FUNCTION institucion.fn_sumar_dias_habiles(p_inicio date, p_dias int) RETURNS date LANGUAGE plpgsql STABLE AS $$
DECLARE d date := p_inicio; n int := 0;
BEGIN
  WHILE n < p_dias LOOP
    d := d + 1;
    IF extract(isodow FROM d) < 6 AND NOT EXISTS (SELECT 1 FROM institucion.calendarios c WHERE c.fecha = d) THEN n := n + 1; END IF;
  END LOOP;
  RETURN d;
END $$;

-- ---------------------------------------------------------------------
-- 3. SEGURIDAD E IDENTIDAD
-- ---------------------------------------------------------------------
CREATE TABLE seguridad.usuarios (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email citext NOT NULL UNIQUE CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  password_hash text NOT NULL,                       -- bcrypt/argon2 generado por la app
  nombres text NOT NULL, apellidos text NOT NULL,
  dni varchar(8) UNIQUE CHECK (dni ~ '^[0-9]{8}$'), telefono varchar(20),
  activo boolean NOT NULL DEFAULT true, debe_cambiar_password boolean NOT NULL DEFAULT true,
  intentos_fallidos smallint NOT NULL DEFAULT 0, bloqueado_hasta timestamptz,
  ultimo_acceso timestamptz, password_cambiada_en timestamptz, eliminado_en timestamptz);
CREATE TABLE seguridad.roles (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, codigo varchar(30) NOT NULL UNIQUE, nombre text NOT NULL, descripcion text);
CREATE TABLE seguridad.permisos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, codigo varchar(60) NOT NULL UNIQUE, descripcion text);
CREATE TABLE seguridad.rol_permisos (
  rol_id bigint NOT NULL REFERENCES seguridad.roles ON DELETE CASCADE,
  permiso_id bigint NOT NULL REFERENCES seguridad.permisos ON DELETE CASCADE, PRIMARY KEY (rol_id, permiso_id));
-- Asignaciones con vigencia y alcance por escuela (NULL = todas)
CREATE TABLE seguridad.usuario_roles (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES seguridad.usuarios, rol_id bigint NOT NULL REFERENCES seguridad.roles,
  escuela_id bigint REFERENCES institucion.escuelas,
  vigente_desde timestamptz NOT NULL DEFAULT now(), vigente_hasta timestamptz, activo boolean NOT NULL DEFAULT true,
  CHECK (vigente_hasta IS NULL OR vigente_hasta > vigente_desde));
CREATE UNIQUE INDEX ux_usuario_rol_activo ON seguridad.usuario_roles (usuario_id, rol_id, COALESCE(escuela_id, 0)) WHERE activo;
CREATE TABLE seguridad.sesiones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), usuario_id bigint NOT NULL REFERENCES seguridad.usuarios ON DELETE CASCADE,
  refresh_token_hash char(64) NOT NULL UNIQUE, ip inet, user_agent text,
  creada_en timestamptz NOT NULL DEFAULT now(), expira_en timestamptz NOT NULL, revocada_en timestamptz);
CREATE TABLE seguridad.historial_accesos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, usuario_id bigint REFERENCES seguridad.usuarios,
  email_intentado citext, exito boolean NOT NULL, ip inet, fecha timestamptz NOT NULL DEFAULT now());
CREATE INDEX ix_accesos_usuario_fecha ON seguridad.historial_accesos (usuario_id, fecha DESC);

-- Registra intento de login y bloquea 15 min tras 5 fallos
CREATE FUNCTION seguridad.fn_registrar_intento(p_email citext, p_exito boolean, p_ip inet DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_id bigint;
BEGIN
  SELECT id INTO v_id FROM seguridad.usuarios WHERE email = p_email;
  INSERT INTO seguridad.historial_accesos (usuario_id, email_intentado, exito, ip) VALUES (v_id, p_email, p_exito, p_ip);
  IF v_id IS NULL THEN RETURN; END IF;
  IF p_exito THEN
    UPDATE seguridad.usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL, ultimo_acceso = now() WHERE id = v_id;
  ELSE
    UPDATE seguridad.usuarios SET intentos_fallidos = intentos_fallidos + 1,
      bloqueado_hasta = CASE WHEN intentos_fallidos + 1 >= 5 THEN now() + interval '15 minutes' ELSE bloqueado_hasta END
    WHERE id = v_id;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 4. ACADÉMICO
-- ---------------------------------------------------------------------
CREATE TABLE academico.estudiantes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, usuario_id bigint NOT NULL UNIQUE REFERENCES seguridad.usuarios,
  escuela_id bigint NOT NULL REFERENCES institucion.escuelas, codigo varchar(15) NOT NULL UNIQUE,
  condicion varchar(20) NOT NULL DEFAULT 'ACTIVO' CHECK (condicion IN ('ACTIVO','EGRESADO','RETIRADO','BACHILLER')));
CREATE TABLE academico.docentes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, usuario_id bigint NOT NULL UNIQUE REFERENCES seguridad.usuarios,
  escuela_id bigint NOT NULL REFERENCES institucion.escuelas, categoria varchar(30),
  max_tesis_asesor smallint NOT NULL DEFAULT 5 CHECK (max_tesis_asesor >= 0));
CREATE TABLE academico.carreras (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, escuela_id bigint NOT NULL REFERENCES institucion.escuelas,
  nombre text NOT NULL, UNIQUE (escuela_id, nombre));
CREATE TABLE academico.lineas_investigacion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, escuela_id bigint NOT NULL REFERENCES institucion.escuelas,
  nombre text NOT NULL, activo boolean NOT NULL DEFAULT true, UNIQUE (escuela_id, nombre));

-- ---------------------------------------------------------------------
-- 5. TESIS Y EXPEDIENTE (máquina de estados)
-- ---------------------------------------------------------------------
CREATE TABLE tesis.estados_expediente (
  codigo varchar(40) PRIMARY KEY, nombre text NOT NULL, es_final boolean NOT NULL DEFAULT false, orden smallint NOT NULL);
CREATE TABLE tesis.estados_transicion (
  desde varchar(40) NOT NULL REFERENCES tesis.estados_expediente, hacia varchar(40) NOT NULL REFERENCES tesis.estados_expediente,
  rol_codigo varchar(30) NOT NULL REFERENCES seguridad.roles (codigo), PRIMARY KEY (desde, hacia, rol_codigo));

CREATE TABLE tesis.tesis (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,                                   -- RN-001
  escuela_id bigint NOT NULL REFERENCES institucion.escuelas,           -- RN-002
  periodo_id bigint REFERENCES institucion.periodos_academicos,
  linea_id bigint REFERENCES academico.lineas_investigacion,
  titulo text NOT NULL CHECK (length(btrim(titulo)) >= 10), area_tematica text,
  modalidad varchar(12) NOT NULL DEFAULT 'INDIVIDUAL' CHECK (modalidad IN ('INDIVIDUAL','GRUPAL')),
  resumen text, palabras_clave text[] NOT NULL DEFAULT '{}',
  creado_por bigint DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios, eliminado_en timestamptz,
  busqueda tsvector GENERATED ALWAYS AS (to_tsvector('spanish'::regconfig, coalesce(titulo,'') || ' ' || coalesce(resumen,''))) STORED);
CREATE INDEX ix_tesis_busqueda ON tesis.tesis USING gin (busqueda);
CREATE INDEX ix_tesis_titulo_trgm ON tesis.tesis USING gin (titulo gin_trgm_ops);
CREATE INDEX ix_tesis_escuela_periodo ON tesis.tesis (escuela_id, periodo_id) WHERE eliminado_en IS NULL;

CREATE TABLE tesis.tesistas (                                            -- RN-003
  tesis_id bigint NOT NULL REFERENCES tesis.tesis, estudiante_id bigint NOT NULL REFERENCES academico.estudiantes,
  es_principal boolean NOT NULL DEFAULT false, activo boolean NOT NULL DEFAULT true, PRIMARY KEY (tesis_id, estudiante_id));
CREATE UNIQUE INDEX ux_tesista_principal ON tesis.tesistas (tesis_id) WHERE es_principal AND activo;

CREATE TABLE tesis.expedientes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tesis_id bigint NOT NULL UNIQUE REFERENCES tesis.tesis,
  codigo varchar(20) NOT NULL UNIQUE, estado_codigo varchar(40) NOT NULL DEFAULT 'BORRADOR' REFERENCES tesis.estados_expediente,
  abierto_en timestamptz NOT NULL DEFAULT now(), cerrado_en timestamptz);
CREATE INDEX ix_expediente_estado ON tesis.expedientes (estado_codigo);
CREATE TABLE tesis.historial_estados (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  estado_anterior varchar(40), estado_nuevo varchar(40) NOT NULL, usuario_id bigint REFERENCES seguridad.usuarios,
  motivo text, fecha timestamptz NOT NULL DEFAULT now());
CREATE INDEX ix_hist_estado_exp ON tesis.historial_estados (expediente_id, fecha);
CREATE TABLE tesis.actuaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  tipo varchar(40) NOT NULL, descripcion text NOT NULL, usuario_id bigint DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios,
  fecha timestamptz NOT NULL DEFAULT now());

-- Contadores de numeración (códigos, resoluciones, actas)
CREATE TABLE servicio.contadores (clave varchar(40) NOT NULL, anio smallint NOT NULL, ultimo integer NOT NULL DEFAULT 0, PRIMARY KEY (clave, anio));
CREATE FUNCTION servicio.fn_siguiente(p_clave text, p_anio int DEFAULT extract(year FROM now())::int) RETURNS int LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  INSERT INTO servicio.contadores AS c (clave, anio, ultimo) VALUES (p_clave, p_anio, 1)
  ON CONFLICT (clave, anio) DO UPDATE SET ultimo = c.ultimo + 1 RETURNING ultimo INTO n;
  RETURN n;
END $$;

CREATE FUNCTION tesis.fn_before_tesis() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.codigo IS NULL THEN
    NEW.codigo := 'T-' || (SELECT codigo FROM institucion.escuelas WHERE id = NEW.escuela_id) || '-' ||
                  extract(year FROM now())::int || '-' || lpad(servicio.fn_siguiente('TESIS-' || NEW.escuela_id)::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_tesis_codigo BEFORE INSERT ON tesis.tesis FOR EACH ROW EXECUTE FUNCTION tesis.fn_before_tesis();

CREATE FUNCTION tesis.fn_after_tesis() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO tesis.expedientes (tesis_id, codigo)
  VALUES (NEW.id, 'EXP-' || extract(year FROM now())::int || '-' || lpad(servicio.fn_siguiente('EXPEDIENTE')::text, 5, '0'));
  RETURN NULL;
END $$;
CREATE TRIGGER trg_tesis_expediente AFTER INSERT ON tesis.tesis FOR EACH ROW EXECUTE FUNCTION tesis.fn_after_tesis();

CREATE FUNCTION tesis.fn_after_expediente() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO tesis.historial_estados (expediente_id, estado_nuevo, usuario_id, motivo)
  VALUES (NEW.id, NEW.estado_codigo, seguridad.usuario_actual(), 'Apertura de expediente');
  RETURN NULL;
END $$;
CREATE TRIGGER trg_exp_historial AFTER INSERT ON tesis.expedientes FOR EACH ROW EXECUTE FUNCTION tesis.fn_after_expediente();

-- El estado solo cambia mediante tesis.fn_cambiar_estado
CREATE FUNCTION tesis.fn_guard_estado() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.estado_codigo IS DISTINCT FROM OLD.estado_codigo AND COALESCE(current_setting('app.cambio_estado', true), '') <> 'on' THEN
    RAISE EXCEPTION 'Use tesis.fn_cambiar_estado() para cambiar el estado del expediente';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_exp_guard BEFORE UPDATE ON tesis.expedientes FOR EACH ROW EXECUTE FUNCTION tesis.fn_guard_estado();

-- Transición autorizada por rol competente (RN-009, regla fundamental). El usuario sale de app.user_id.
CREATE FUNCTION tesis.fn_cambiar_estado(p_expediente bigint, p_nuevo text, p_motivo text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_uid bigint := seguridad.usuario_actual(); v_actual text; v_tesis bigint; v_esc bigint; v_ok boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sesión sin usuario (app.user_id)'; END IF;
  SELECT e.estado_codigo, e.tesis_id, t.escuela_id INTO v_actual, v_tesis, v_esc
    FROM tesis.expedientes e JOIN tesis.tesis t ON t.id = e.tesis_id WHERE e.id = p_expediente FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'Expediente % no existe', p_expediente; END IF;
  SELECT EXISTS (
    SELECT 1 FROM seguridad.usuario_roles ur JOIN seguridad.roles r ON r.id = ur.rol_id
      JOIN tesis.estados_transicion et ON et.rol_codigo = r.codigo AND et.desde = v_actual AND et.hacia = p_nuevo
    WHERE ur.usuario_id = v_uid AND ur.activo AND ur.vigente_desde <= now() AND (ur.vigente_hasta IS NULL OR ur.vigente_hasta > now())
      AND (ur.escuela_id IS NULL OR ur.escuela_id = v_esc)
      AND (r.codigo <> 'ESTUDIANTE' OR EXISTS (SELECT 1 FROM tesis.tesistas ts JOIN academico.estudiantes es ON es.id = ts.estudiante_id
            WHERE ts.tesis_id = v_tesis AND es.usuario_id = v_uid AND ts.activo))
      AND (r.codigo <> 'ASESOR' OR EXISTS (SELECT 1 FROM tesis.asignaciones_asesor a JOIN academico.docentes d ON d.id = a.docente_id
            WHERE a.tesis_id = v_tesis AND d.usuario_id = v_uid AND a.estado IN ('DESIGNADO','ACEPTADO')))
  ) INTO v_ok;
  IF NOT v_ok THEN RAISE EXCEPTION 'Transición % -> % no permitida para el usuario %', v_actual, p_nuevo, v_uid USING ERRCODE = 'insufficient_privilege'; END IF;
  PERFORM set_config('app.cambio_estado', 'on', true);
  UPDATE tesis.expedientes SET estado_codigo = p_nuevo, cerrado_en = CASE WHEN p_nuevo = 'CERRADO' THEN now() ELSE NULL END WHERE id = p_expediente;
  PERFORM set_config('app.cambio_estado', 'off', true);
  INSERT INTO tesis.historial_estados (expediente_id, estado_anterior, estado_nuevo, usuario_id, motivo)
  VALUES (p_expediente, v_actual, p_nuevo, v_uid, p_motivo);
END $$;

-- Asesoramiento (historial = filas anteriores; nunca se borran)
CREATE TABLE tesis.asignaciones_asesor (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tesis_id bigint NOT NULL REFERENCES tesis.tesis,
  docente_id bigint NOT NULL REFERENCES academico.docentes,
  estado varchar(12) NOT NULL DEFAULT 'PROPUESTO' CHECK (estado IN ('PROPUESTO','DESIGNADO','ACEPTADO','RENUNCIADO','REEMPLAZADO')),
  designado_por bigint REFERENCES seguridad.usuarios, vigente_desde date, vigente_hasta date, motivo_fin text,
  CHECK (vigente_hasta IS NULL OR vigente_desde IS NULL OR vigente_hasta >= vigente_desde));
CREATE UNIQUE INDEX ux_asesor_vigente ON tesis.asignaciones_asesor (tesis_id) WHERE estado IN ('DESIGNADO','ACEPTADO');
CREATE FUNCTION tesis.fn_carga_asesor() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_max int; v_n int;
BEGIN
  IF NEW.estado IN ('DESIGNADO','ACEPTADO') THEN
    SELECT max_tesis_asesor INTO v_max FROM academico.docentes WHERE id = NEW.docente_id;
    SELECT count(*) INTO v_n FROM tesis.asignaciones_asesor WHERE docente_id = NEW.docente_id AND estado IN ('DESIGNADO','ACEPTADO') AND id <> COALESCE(NEW.id, -1);
    IF v_n >= v_max THEN RAISE EXCEPTION 'El docente alcanzó su carga máxima de asesoría (%)', v_max; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_carga_asesor BEFORE INSERT OR UPDATE ON tesis.asignaciones_asesor FOR EACH ROW EXECUTE FUNCTION tesis.fn_carga_asesor();

-- ---------------------------------------------------------------------
-- 6. DOCUMENTAL
-- ---------------------------------------------------------------------
CREATE TABLE documental.tipos_documento (
  id smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, codigo varchar(30) NOT NULL UNIQUE, nombre text NOT NULL,
  obligatorio boolean NOT NULL DEFAULT false);
CREATE TABLE documental.documentos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  tipo_id smallint NOT NULL REFERENCES documental.tipos_documento, titulo text NOT NULL,
  version_actual integer NOT NULL DEFAULT 0, eliminado_en timestamptz);
CREATE INDEX ix_doc_exp_tipo ON documental.documentos (expediente_id, tipo_id);
CREATE TABLE documental.versiones_documento (                            -- RN-005/006/008: versiones inmutables
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, documento_id bigint NOT NULL REFERENCES documental.documentos,
  numero integer, ruta_almacenamiento text NOT NULL, nombre_original text NOT NULL, mime_type varchar(100) NOT NULL,
  tamano_bytes bigint NOT NULL CHECK (tamano_bytes > 0), sha256 char(64) NOT NULL,
  subido_por bigint DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios,
  formal boolean NOT NULL DEFAULT false, subido_en timestamptz NOT NULL DEFAULT now(), UNIQUE (documento_id, numero));
CREATE TABLE documental.anexos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, version_id bigint NOT NULL REFERENCES documental.versiones_documento,
  nombre text NOT NULL, ruta_almacenamiento text NOT NULL, mime_type varchar(100), sha256 char(64) NOT NULL);

CREATE FUNCTION documental.fn_version() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_estado text; v_n int;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT e.estado_codigo INTO v_estado FROM documental.documentos d JOIN tesis.expedientes e ON e.id = d.expediente_id
      WHERE d.id = NEW.documento_id FOR UPDATE OF d;
    IF v_estado = 'CERRADO' THEN RAISE EXCEPTION 'Expediente cerrado: no admite nuevas versiones (RN-015)'; END IF;
    SELECT COALESCE(max(numero), 0) + 1 INTO v_n FROM documental.versiones_documento WHERE documento_id = NEW.documento_id;
    NEW.numero := v_n;
    UPDATE documental.documentos SET version_actual = v_n WHERE id = NEW.documento_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' OR OLD.formal THEN
    RAISE EXCEPTION 'Las versiones presentadas formalmente no se modifican ni eliminan (RN-008, RN-017)';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_version BEFORE INSERT OR UPDATE OR DELETE ON documental.versiones_documento FOR EACH ROW EXECUTE FUNCTION documental.fn_version();

CREATE TABLE documental.plantillas_documento (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, codigo varchar(40) NOT NULL, version integer NOT NULL DEFAULT 1,
  nombre text NOT NULL, contenido text NOT NULL, activo boolean NOT NULL DEFAULT true, UNIQUE (codigo, version));
CREATE TABLE documental.documentos_generados (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  plantilla_id bigint NOT NULL REFERENCES documental.plantillas_documento, numero varchar(30),
  ruta_almacenamiento text NOT NULL, sha256 char(64) NOT NULL,
  emitido_por bigint DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios, emitido_en timestamptz NOT NULL DEFAULT now());
CREATE TABLE documental.resoluciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  anio smallint NOT NULL DEFAULT extract(year FROM now())::smallint, numero integer NOT NULL, fecha date NOT NULL DEFAULT current_date,
  asunto text NOT NULL, documento_generado_id bigint REFERENCES documental.documentos_generados,
  autoridad_id bigint REFERENCES seguridad.usuarios, UNIQUE (anio, numero));
CREATE TABLE documental.repositorio_tesis (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tesis_id bigint NOT NULL UNIQUE REFERENCES tesis.tesis,
  version_id bigint NOT NULL REFERENCES documental.versiones_documento, anio smallint NOT NULL,
  nivel_acceso varchar(12) NOT NULL DEFAULT 'RESTRINGIDO' CHECK (nivel_acceso IN ('PUBLICO','INSTITUCIONAL','RESTRINGIDO')),
  autorizacion_publicacion boolean NOT NULL DEFAULT false, doi text, publicado_en timestamptz,
  CHECK (nivel_acceso <> 'PUBLICO' OR autorizacion_publicacion));

-- ---------------------------------------------------------------------
-- 7. REVISIÓN, EVALUACIÓN Y SEGUIMIENTO
-- ---------------------------------------------------------------------
CREATE TABLE tesis.revisiones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  version_id bigint NOT NULL REFERENCES documental.versiones_documento,                -- RN-005
  revisor_id bigint NOT NULL REFERENCES seguridad.usuarios,
  tipo varchar(15) NOT NULL DEFAULT 'ACADEMICA' CHECK (tipo IN ('ADMINISTRATIVA','ACADEMICA','FINAL')),
  estado varchar(12) NOT NULL DEFAULT 'ASIGNADA' CHECK (estado IN ('ASIGNADA','EN_CURSO','COMPLETADA')),
  asignada_en timestamptz NOT NULL DEFAULT now(), completada_en timestamptz);
CREATE TABLE tesis.observaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, revision_id bigint NOT NULL REFERENCES tesis.revisiones,
  seccion text, clasificacion varchar(15) CHECK (clasificacion IN ('FORMA','FONDO','METODOLOGIA','REFERENCIAS')),
  descripcion text NOT NULL,
  estado varchar(12) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE','EN_PROCESO','LEVANTADA','EN_VERIFICACION','ACEPTADA','NO_LEVANTADA','CERRADA')),
  responsable_id bigint NOT NULL DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios);   -- RN-007
CREATE TABLE tesis.respuestas_observacion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, observacion_id bigint NOT NULL REFERENCES tesis.observaciones,
  autor_id bigint NOT NULL DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios, texto text NOT NULL,
  version_id bigint REFERENCES documental.versiones_documento, creada_en timestamptz NOT NULL DEFAULT now());
CREATE TABLE tesis.evaluaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  tipo varchar(10) NOT NULL CHECK (tipo IN ('PLAN','INFORME')), ronda smallint NOT NULL DEFAULT 1,
  evaluador_id bigint NOT NULL REFERENCES seguridad.usuarios,
  dictamen varchar(12) CHECK (dictamen IN ('APROBADO','OBSERVADO','DESAPROBADO')), puntaje numeric(5,2) CHECK (puntaje >= 0),
  comentarios text, evaluado_en timestamptz, UNIQUE (expediente_id, tipo, ronda, evaluador_id));
CREATE TABLE tesis.dictamenes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, expediente_id bigint NOT NULL REFERENCES tesis.expedientes,
  tipo varchar(10) NOT NULL CHECK (tipo IN ('PLAN','INFORME')), resultado varchar(12) NOT NULL CHECK (resultado IN ('APROBADO','OBSERVADO','DESAPROBADO')),
  fundamento text, emitido_por bigint NOT NULL DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios,
  emitido_en timestamptz NOT NULL DEFAULT now());

CREATE TABLE tesis.cronogramas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tesis_id bigint NOT NULL REFERENCES tesis.tesis,
  version smallint NOT NULL DEFAULT 1, vigente boolean NOT NULL DEFAULT true, UNIQUE (tesis_id, version));
CREATE TABLE tesis.actividades (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, cronograma_id bigint NOT NULL REFERENCES tesis.cronogramas,
  nombre text NOT NULL, fecha_inicio date NOT NULL, fecha_fin date NOT NULL, completada boolean NOT NULL DEFAULT false,
  CHECK (fecha_fin >= fecha_inicio));
CREATE TABLE tesis.avances (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actividad_id bigint NOT NULL REFERENCES tesis.actividades,
  porcentaje smallint NOT NULL CHECK (porcentaje BETWEEN 0 AND 100), descripcion text,
  version_id bigint REFERENCES documental.versiones_documento,
  registrado_por bigint NOT NULL DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios, registrado_en timestamptz NOT NULL DEFAULT now());
CREATE TABLE tesis.reuniones_asesoria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tesis_id bigint NOT NULL REFERENCES tesis.tesis,
  asignacion_id bigint NOT NULL REFERENCES tesis.asignaciones_asesor, fecha timestamptz NOT NULL, acuerdos text, asistio boolean);

-- ---------------------------------------------------------------------
-- 8. SUSTENTACIÓN
-- ---------------------------------------------------------------------
CREATE TABLE sustentacion.funciones_jurado (codigo varchar(15) PRIMARY KEY, nombre text NOT NULL);
CREATE TABLE sustentacion.designaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tesis_id bigint NOT NULL REFERENCES tesis.tesis,
  estado varchar(10) NOT NULL DEFAULT 'VIGENTE' CHECK (estado IN ('VIGENTE','SUSTITUIDA','ANULADA')),
  resolucion_id bigint REFERENCES documental.resoluciones, designada_por bigint DEFAULT seguridad.usuario_actual() REFERENCES seguridad.usuarios,
  vigente_desde date NOT NULL DEFAULT current_date, vigente_hasta date);
CREATE UNIQUE INDEX ux_designacion_vigente ON sustentacion.designaciones (tesis_id) WHERE estado = 'VIGENTE';
CREATE TABLE sustentacion.designacion_integrantes (                       -- RN-011 (jurados)
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, designacion_id bigint NOT NULL REFERENCES sustentacion.designaciones ON DELETE CASCADE,
  docente_id bigint NOT NULL REFERENCES academico.docentes, funcion_codigo varchar(15) NOT NULL REFERENCES sustentacion.funciones_jurado,
  aceptacion varchar(10) NOT NULL DEFAULT 'PENDIENTE' CHECK (aceptacion IN ('PENDIENTE','ACEPTADA','IMPEDIDO')), motivo_impedimento text,
  UNIQUE (designacion_id, docente_id));
CREATE UNIQUE INDEX ux_un_presidente ON sustentacion.designacion_integrantes (designacion_id) WHERE funcion_codigo = 'PRESIDENTE';

CREATE FUNCTION sustentacion.fn_compat_jurado() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM sustentacion.designaciones d JOIN tesis.asignaciones_asesor a ON a.tesis_id = d.tesis_id
             WHERE d.id = NEW.designacion_id AND a.docente_id = NEW.docente_id AND a.estado IN ('DESIGNADO','ACEPTADO')) THEN
    RAISE EXCEPTION 'Incompatibilidad: el asesor de la tesis no puede integrar el jurado';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_compat_jurado BEFORE INSERT OR UPDATE OF docente_id ON sustentacion.designacion_integrantes FOR EACH ROW EXECUTE FUNCTION sustentacion.fn_compat_jurado();

CREATE TABLE sustentacion.ambientes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nombre text NOT NULL UNIQUE, aforo smallint, activo boolean NOT NULL DEFAULT true);
CREATE TABLE sustentacion.sustentaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tesis_id bigint NOT NULL REFERENCES tesis.tesis,
  designacion_id bigint NOT NULL REFERENCES sustentacion.designaciones, ambiente_id bigint REFERENCES sustentacion.ambientes,
  fecha_hora timestamptz NOT NULL, fecha_fin timestamptz NOT NULL,
  modalidad varchar(12) NOT NULL DEFAULT 'PRESENCIAL' CHECK (modalidad IN ('PRESENCIAL','VIRTUAL','MIXTA')), enlace_virtual text,
  estado varchar(12) NOT NULL DEFAULT 'PROGRAMADA' CHECK (estado IN ('PROGRAMADA','REPROGRAMADA','REALIZADA','CANCELADA')),
  nota_final numeric(5,2), resultado varchar(12) CHECK (resultado IN ('APROBADO','DESAPROBADO')), CHECK (fecha_fin > fecha_hora),
  EXCLUDE USING gist (ambiente_id WITH =, tstzrange(fecha_hora, fecha_fin) WITH &&) WHERE (estado IN ('PROGRAMADA','REPROGRAMADA') AND ambiente_id IS NOT NULL));
CREATE UNIQUE INDEX ux_sust_activa ON sustentacion.sustentaciones (tesis_id) WHERE estado IN ('PROGRAMADA','REPROGRAMADA');
CREATE TABLE sustentacion.disponibilidad_jurados (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, docente_id bigint NOT NULL REFERENCES academico.docentes,
  inicio timestamptz NOT NULL, fin timestamptz NOT NULL, disponible boolean NOT NULL DEFAULT true, CHECK (fin > inicio));

CREATE FUNCTION servicio.fn_config_num(p_clave text, p_defecto numeric) RETURNS numeric LANGUAGE sql STABLE AS
$$ SELECT COALESCE((SELECT (valor #>> '{}')::numeric FROM servicio.configuraciones WHERE clave = p_clave AND escuela_id IS NULL), p_defecto) $$;

-- RN-010: no se programa sin requisitos (estado correcto, jurado mínimo aceptado)
CREATE FUNCTION sustentacion.fn_validar_programacion() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_estado text; v_n int;
BEGIN
  SELECT estado_codigo INTO v_estado FROM tesis.expedientes WHERE tesis_id = NEW.tesis_id;
  IF v_estado NOT IN ('JURADO_DESIGNADO','SUSTENTACION_PROGRAMADA') THEN
    RAISE EXCEPTION 'Requisitos incumplidos: el expediente está en estado % (RN-010)', v_estado; END IF;
  SELECT count(*) INTO v_n FROM sustentacion.designacion_integrantes WHERE designacion_id = NEW.designacion_id
     AND aceptacion = 'ACEPTADA' AND funcion_codigo <> 'SUPLENTE';
  IF v_n < servicio.fn_config_num('jurado.min_miembros', 3) THEN
    RAISE EXCEPTION 'El jurado no tiene el mínimo de miembros que aceptaron la designación'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_valida_prog BEFORE INSERT ON sustentacion.sustentaciones FOR EACH ROW EXECUTE FUNCTION sustentacion.fn_validar_programacion();

CREATE TABLE sustentacion.criterios_evaluacion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, escuela_id bigint REFERENCES institucion.escuelas, codigo varchar(30) NOT NULL,
  nombre text NOT NULL, peso numeric(5,2) NOT NULL CHECK (peso > 0), puntaje_max numeric(5,2) NOT NULL, activo boolean NOT NULL DEFAULT true);
CREATE UNIQUE INDEX ux_criterio ON sustentacion.criterios_evaluacion (codigo, COALESCE(escuela_id, 0));
CREATE TABLE sustentacion.calificaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sustentacion_id bigint NOT NULL REFERENCES sustentacion.sustentaciones,
  integrante_id bigint NOT NULL REFERENCES sustentacion.designacion_integrantes, nota numeric(5,2) NOT NULL CHECK (nota >= 0),
  preguntas text, observaciones text, registrada_en timestamptz NOT NULL DEFAULT now(), UNIQUE (sustentacion_id, integrante_id));
CREATE TABLE sustentacion.calificacion_detalle (
  calificacion_id bigint NOT NULL REFERENCES sustentacion.calificaciones ON DELETE CASCADE,
  criterio_id bigint NOT NULL REFERENCES sustentacion.criterios_evaluacion, puntaje numeric(5,2) NOT NULL CHECK (puntaje >= 0),
  PRIMARY KEY (calificacion_id, criterio_id));
CREATE TABLE sustentacion.actas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sustentacion_id bigint NOT NULL UNIQUE REFERENCES sustentacion.sustentaciones,
  numero varchar(20), resultado varchar(12) NOT NULL CHECK (resultado IN ('APROBADO','DESAPROBADO')), nota_final numeric(5,2) NOT NULL,
  documento_generado_id bigint REFERENCES documental.documentos_generados, sha256 char(64),
  emitida boolean NOT NULL DEFAULT false, emitida_en timestamptz, emitida_por bigint REFERENCES seguridad.usuarios);

-- RN-011/012: solo jurados vigentes y aceptados; nota dentro de la escala configurada
CREATE FUNCTION sustentacion.fn_validar_calificacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM sustentacion.sustentaciones s JOIN sustentacion.designacion_integrantes i ON i.designacion_id = s.designacion_id
      JOIN sustentacion.designaciones d ON d.id = s.designacion_id
      WHERE s.id = NEW.sustentacion_id AND i.id = NEW.integrante_id AND d.estado = 'VIGENTE' AND i.aceptacion = 'ACEPTADA') THEN
    RAISE EXCEPTION 'El jurado no tiene designación vigente y aceptada para esta sustentación (RN-011)'; END IF;
  IF NEW.nota > servicio.fn_config_num('calificacion.nota_maxima', 20) THEN RAISE EXCEPTION 'Nota fuera de la escala oficial (RN-012)'; END IF;
  IF EXISTS (SELECT 1 FROM sustentacion.actas WHERE sustentacion_id = NEW.sustentacion_id AND emitida) THEN
    RAISE EXCEPTION 'El acta ya fue emitida: no se admiten calificaciones'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_valida_calif BEFORE INSERT OR UPDATE ON sustentacion.calificaciones FOR EACH ROW EXECUTE FUNCTION sustentacion.fn_validar_calificacion();

-- RN-013: actas emitidas inmutables
CREATE FUNCTION sustentacion.fn_acta_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.emitida THEN RAISE EXCEPTION 'Acta emitida: no se puede eliminar (RN-013)'; END IF;
  IF TG_OP = 'UPDATE' AND OLD.emitida THEN RAISE EXCEPTION 'Acta emitida: no se puede modificar (RN-013)'; END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER trg_acta_inmutable BEFORE UPDATE OR DELETE ON sustentacion.actas FOR EACH ROW EXECUTE FUNCTION sustentacion.fn_acta_inmutable();

-- Consolidación (promedio simple; reemplazar según reglamento oficial: no hay fórmula única)
CREATE FUNCTION sustentacion.fn_consolidar(p_sustentacion bigint) RETURNS numeric LANGUAGE plpgsql AS $$
DECLARE v_prom numeric(5,2); v_n int;
BEGIN
  SELECT round(avg(nota), 2), count(*) INTO v_prom, v_n FROM sustentacion.calificaciones WHERE sustentacion_id = p_sustentacion;
  IF v_n < servicio.fn_config_num('jurado.min_miembros', 3) THEN RAISE EXCEPTION 'Faltan calificaciones de jurados (% registradas)', v_n; END IF;
  UPDATE sustentacion.sustentaciones SET nota_final = v_prom, estado = 'REALIZADA',
     resultado = CASE WHEN v_prom >= servicio.fn_config_num('calificacion.nota_aprobatoria', 11) THEN 'APROBADO' ELSE 'DESAPROBADO' END
   WHERE id = p_sustentacion;
  RETURN v_prom;
END $$;

-- ---------------------------------------------------------------------
-- 9. SERVICIOS: notificaciones, configuración
-- ---------------------------------------------------------------------
CREATE TABLE servicio.notificaciones (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, usuario_id bigint NOT NULL REFERENCES seguridad.usuarios ON DELETE CASCADE,
  expediente_id bigint REFERENCES tesis.expedientes, tipo varchar(40) NOT NULL, titulo text NOT NULL, mensaje text,
  canal varchar(10) NOT NULL DEFAULT 'APP' CHECK (canal IN ('APP','EMAIL')),
  estado_envio varchar(10) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado_envio IN ('PENDIENTE','ENVIADA','FALLIDA')), intentos smallint NOT NULL DEFAULT 0,
  creada_en timestamptz NOT NULL DEFAULT now(), leida_en timestamptz);
CREATE INDEX ix_notif_usuario_no_leidas ON servicio.notificaciones (usuario_id, creada_en DESC) WHERE leida_en IS NULL;
CREATE INDEX ix_notif_pendientes ON servicio.notificaciones (creada_en) WHERE estado_envio = 'PENDIENTE';
CREATE TABLE servicio.configuraciones (
  clave varchar(60) NOT NULL, escuela_id bigint REFERENCES institucion.escuelas, valor jsonb NOT NULL, descripcion text);   -- RN-016
CREATE UNIQUE INDEX ux_config ON servicio.configuraciones (clave, COALESCE(escuela_id, 0));
CREATE UNIQUE INDEX ux_config_global ON servicio.configuraciones (clave) WHERE escuela_id IS NULL;

-- ---------------------------------------------------------------------
-- 10. AUDITORÍA (particionada por mes, inmutable)
-- ---------------------------------------------------------------------
CREATE SEQUENCE auditoria.seq_registro;
CREATE TABLE auditoria.registro (
  id bigint NOT NULL DEFAULT nextval('auditoria.seq_registro'), fecha timestamptz NOT NULL DEFAULT now(),
  usuario_id bigint, tabla text NOT NULL, operacion char(1) NOT NULL, registro_id text, expediente_id bigint,
  datos_anteriores jsonb, datos_nuevos jsonb, motivo text, ip inet, PRIMARY KEY (id, fecha)) PARTITION BY RANGE (fecha);
CREATE TABLE auditoria.registro_default PARTITION OF auditoria.registro DEFAULT;
CREATE INDEX ix_audit_tabla_reg ON auditoria.registro (tabla, registro_id);
CREATE INDEX ix_audit_usuario ON auditoria.registro (usuario_id, fecha DESC);
CREATE INDEX ix_audit_exp ON auditoria.registro (expediente_id) WHERE expediente_id IS NOT NULL;
CREATE TRIGGER trg_audit_inmutable BEFORE UPDATE OR DELETE ON auditoria.registro FOR EACH ROW EXECUTE FUNCTION servicio.fn_inmutable();

CREATE FUNCTION auditoria.fn_crear_particion(p_mes date) RETURNS void LANGUAGE plpgsql AS $$
DECLARE d date := date_trunc('month', p_mes)::date;
BEGIN
  EXECUTE format('CREATE TABLE IF NOT EXISTS auditoria.registro_%s PARTITION OF auditoria.registro FOR VALUES FROM (%L) TO (%L)',
                 to_char(d, 'YYYY_MM'), d, (d + interval '1 month')::date);
END $$;
SELECT auditoria.fn_crear_particion((date_trunc('month', now()) + (g || ' month')::interval)::date) FROM generate_series(-1, 24) g;

CREATE FUNCTION auditoria.fn_auditar() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE o jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) - 'password_hash' END;
        n jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) - 'password_hash' END;
BEGIN
  INSERT INTO auditoria.registro (usuario_id, tabla, operacion, registro_id, expediente_id, datos_anteriores, datos_nuevos, motivo, ip)
  VALUES (seguridad.usuario_actual(), TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME, left(TG_OP, 1),
          COALESCE(n ->> 'id', o ->> 'id'), NULLIF(COALESCE(n ->> 'expediente_id', o ->> 'expediente_id'), '')::bigint,
          o, n, NULLIF(current_setting('app.motivo', true), ''), NULLIF(current_setting('app.ip', true), '')::inet);
  RETURN NULL;
END $$;

-- ---------------------------------------------------------------------
-- 11. VISTAS Y ESTADÍSTICAS
-- ---------------------------------------------------------------------
CREATE VIEW tesis.v_tesis_resumen WITH (security_invoker = true) AS
SELECT t.id, t.codigo, t.titulo, es.nombre AS escuela, p.codigo AS periodo, e.id AS expediente_id, e.codigo AS expediente, e.estado_codigo AS estado,
       (SELECT string_agg(u.apellidos || ', ' || u.nombres, '; ') FROM tesis.tesistas ts JOIN academico.estudiantes st ON st.id = ts.estudiante_id
         JOIN seguridad.usuarios u ON u.id = st.usuario_id WHERE ts.tesis_id = t.id AND ts.activo) AS tesistas,
       (SELECT u.apellidos || ', ' || u.nombres FROM tesis.asignaciones_asesor a JOIN academico.docentes d ON d.id = a.docente_id
         JOIN seguridad.usuarios u ON u.id = d.usuario_id WHERE a.tesis_id = t.id AND a.estado IN ('DESIGNADO','ACEPTADO')) AS asesor
FROM tesis.tesis t JOIN institucion.escuelas es ON es.id = t.escuela_id
JOIN tesis.expedientes e ON e.tesis_id = t.id LEFT JOIN institucion.periodos_academicos p ON p.id = t.periodo_id WHERE t.eliminado_en IS NULL;

CREATE VIEW tesis.v_carga_asesores AS
SELECT d.id AS docente_id, u.apellidos || ', ' || u.nombres AS docente, d.max_tesis_asesor AS maximo,
       count(a.id) FILTER (WHERE a.estado IN ('DESIGNADO','ACEPTADO')) AS activas
FROM academico.docentes d JOIN seguridad.usuarios u ON u.id = d.usuario_id LEFT JOIN tesis.asignaciones_asesor a ON a.docente_id = d.id GROUP BY d.id, u.apellidos, u.nombres, d.max_tesis_asesor;

CREATE VIEW tesis.v_actividades_vencidas AS
SELECT a.id, c.tesis_id, a.nombre, a.fecha_fin, current_date - a.fecha_fin AS dias_retraso
FROM tesis.actividades a JOIN tesis.cronogramas c ON c.id = a.cronograma_id AND c.vigente WHERE NOT a.completada AND a.fecha_fin < current_date;

-- Estadísticas para GET /reportes/estadisticas (respeta RLS del usuario que consulta)
CREATE FUNCTION servicio.fn_estadisticas(p_periodo text DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE AS $$
WITH base AS (
  SELECT t.id, e.estado_codigo, es.nombre AS escuela FROM tesis.tesis t JOIN tesis.expedientes e ON e.tesis_id = t.id
  JOIN institucion.escuelas es ON es.id = t.escuela_id LEFT JOIN institucion.periodos_academicos p ON p.id = t.periodo_id
  WHERE t.eliminado_en IS NULL AND (COALESCE(p_periodo, '') = '' OR p.codigo = p_periodo))
SELECT jsonb_build_object(
  'tesisRegistradas', (SELECT count(*) FROM base),
  'tesisAprobadas', (SELECT count(*) FROM base WHERE estado_codigo IN ('SUSTENTADO_APROBADO','CORRECCIONES_FINALES','VERSION_DEFINITIVA','CERRADO')),
  'tesisDesaprobadas', (SELECT count(*) FROM base WHERE estado_codigo IN ('PLAN_DESAPROBADO','SUSTENTADO_DESAPROBADO')),
  'tesisPorEstado', COALESCE((SELECT jsonb_object_agg(estado_codigo, n) FROM (SELECT estado_codigo, count(*) n FROM base GROUP BY 1) x), '{}'),
  'tesisPorEscuela', COALESCE((SELECT jsonb_object_agg(escuela, n) FROM (SELECT escuela, count(*) n FROM base GROUP BY 1) x), '{}')) $$;

-- ---------------------------------------------------------------------
-- 12. MANTENIMIENTO
-- ---------------------------------------------------------------------
CREATE FUNCTION seguridad.fn_purgar_sesiones() RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN DELETE FROM seguridad.sesiones WHERE expira_en < now() - interval '30 days' OR revocada_en < now() - interval '30 days'; GET DIAGNOSTICS n = ROW_COUNT; RETURN n; END $$;
-- Programar con pg_cron o el scheduler de la app:
--   mensual: SELECT auditoria.fn_crear_particion((now() + interval '13 months')::date);
--   diario:  SELECT seguridad.fn_purgar_sesiones();

-- ---------------------------------------------------------------------
-- 13. SEMILLAS
-- ---------------------------------------------------------------------
INSERT INTO institucion.universidades (nombre, siglas) VALUES ('Universidad Nacional Micaela Bastidas de Apurímac', 'UNAMBA');
INSERT INTO seguridad.roles (codigo, nombre) VALUES
 ('SUPERADMIN','Superadministrador'),('ADMIN','Administrador institucional'),('COORDINADOR','Coordinador de investigación'),
 ('DIRECTOR','Director de escuela'),('SECRETARIA','Secretaría / personal administrativo'),('ESTUDIANTE','Estudiante'),
 ('ASESOR','Asesor'),('EVALUADOR','Evaluador'),('JURADO','Jurado'),('AUTORIDAD','Autoridad competente');
INSERT INTO seguridad.permisos (codigo) VALUES
 ('usuario.gestionar'),('tesis.crear'),('tesis.ver'),('tesis.presentar_plan'),('asesor.designar'),('revision.crear'),('observacion.registrar'),
 ('observacion.responder'),('evaluacion.registrar'),('seguimiento.registrar'),('jurado.designar'),('sustentacion.programar'),
 ('calificacion.registrar'),('acta.generar'),('acta.emitir'),('resolucion.emitir'),('reporte.ver'),('auditoria.ver'),('configuracion.gestionar'),('repositorio.publicar');
INSERT INTO seguridad.rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM (VALUES
 ('SUPERADMIN', ARRAY['usuario.gestionar','configuracion.gestionar','auditoria.ver','reporte.ver']),
 ('ADMIN',      ARRAY['usuario.gestionar','configuracion.gestionar','reporte.ver','tesis.ver']),
 ('COORDINADOR',ARRAY['tesis.ver','asesor.designar','jurado.designar','sustentacion.programar','evaluacion.registrar','acta.generar','reporte.ver','repositorio.publicar']),
 ('DIRECTOR',   ARRAY['tesis.ver','asesor.designar','jurado.designar','reporte.ver']),
 ('SECRETARIA', ARRAY['tesis.ver','sustentacion.programar','acta.generar','revision.crear']),
 ('ESTUDIANTE', ARRAY['tesis.crear','tesis.ver','tesis.presentar_plan','observacion.responder','seguimiento.registrar']),
 ('ASESOR',     ARRAY['tesis.ver','revision.crear','observacion.registrar','seguimiento.registrar']),
 ('EVALUADOR',  ARRAY['tesis.ver','revision.crear','observacion.registrar','evaluacion.registrar']),
 ('JURADO',     ARRAY['tesis.ver','calificacion.registrar','observacion.registrar']),
 ('AUTORIDAD',  ARRAY['tesis.ver','resolucion.emitir','acta.emitir','jurado.designar','reporte.ver'])) v(rol, perms)
JOIN seguridad.roles r ON r.codigo = v.rol CROSS JOIN LATERAL unnest(v.perms) pc(c) JOIN seguridad.permisos p ON p.codigo = pc.c;

INSERT INTO tesis.estados_expediente (codigo, nombre, es_final, orden) VALUES
 ('BORRADOR','Borrador',false,1),('PRESENTADO','Presentado',false,2),('EN_VALIDACION','En validación',false,3),
 ('OBSERVADO_ADMIN','Observado administrativamente',false,4),('SUBSANACION_PENDIENTE','Subsanación pendiente',false,5),
 ('ADMITIDO','Admitido a evaluación',false,6),('EN_EVALUACION','En evaluación',false,7),('PLAN_APROBADO','Plan aprobado',false,8),
 ('PLAN_DESAPROBADO','Plan desaprobado',true,9),('EN_EJECUCION','En ejecución',false,10),('INFORME_PRESENTADO','Informe presentado',false,11),
 ('INFORME_EN_REVISION','Informe en revisión',false,12),('INFORME_APROBADO','Informe aprobado',false,13),('JURADO_DESIGNADO','Jurado designado',false,14),
 ('SUSTENTACION_PROGRAMADA','Sustentación programada',false,15),('SUSTENTADO_APROBADO','Sustentado: aprobado',false,16),
 ('SUSTENTADO_DESAPROBADO','Sustentado: desaprobado',true,17),('CORRECCIONES_FINALES','Correcciones finales',false,18),
 ('VERSION_DEFINITIVA','Versión definitiva recibida',false,19),('CERRADO','Cerrado',true,20),('RETIRADO','Retirado',true,21),('ARCHIVADO','Archivado',true,22);
INSERT INTO tesis.estados_transicion (desde, hacia, rol_codigo) VALUES
 ('BORRADOR','PRESENTADO','ESTUDIANTE'),('PRESENTADO','EN_VALIDACION','SECRETARIA'),
 ('EN_VALIDACION','OBSERVADO_ADMIN','SECRETARIA'),('OBSERVADO_ADMIN','PRESENTADO','ESTUDIANTE'),
 ('EN_VALIDACION','ADMITIDO','SECRETARIA'),('EN_VALIDACION','ADMITIDO','COORDINADOR'),('ADMITIDO','EN_EVALUACION','COORDINADOR'),
 ('EN_EVALUACION','SUBSANACION_PENDIENTE','COORDINADOR'),('EN_EVALUACION','SUBSANACION_PENDIENTE','EVALUADOR'),('SUBSANACION_PENDIENTE','EN_EVALUACION','COORDINADOR'),
 ('EN_EVALUACION','PLAN_APROBADO','COORDINADOR'),('EN_EVALUACION','PLAN_APROBADO','AUTORIDAD'),('EN_EVALUACION','PLAN_DESAPROBADO','COORDINADOR'),
 ('PLAN_APROBADO','EN_EJECUCION','COORDINADOR'),('PLAN_APROBADO','EN_EJECUCION','DIRECTOR'),
 ('EN_EJECUCION','INFORME_PRESENTADO','ESTUDIANTE'),('INFORME_PRESENTADO','INFORME_EN_REVISION','ASESOR'),('INFORME_PRESENTADO','INFORME_EN_REVISION','COORDINADOR'),
 ('INFORME_EN_REVISION','INFORME_APROBADO','COORDINADOR'),('INFORME_EN_REVISION','EN_EJECUCION','COORDINADOR'),
 ('INFORME_APROBADO','JURADO_DESIGNADO','COORDINADOR'),('INFORME_APROBADO','JURADO_DESIGNADO','DIRECTOR'),('INFORME_APROBADO','JURADO_DESIGNADO','AUTORIDAD'),
 ('JURADO_DESIGNADO','SUSTENTACION_PROGRAMADA','SECRETARIA'),('JURADO_DESIGNADO','SUSTENTACION_PROGRAMADA','COORDINADOR'),
 ('SUSTENTACION_PROGRAMADA','JURADO_DESIGNADO','COORDINADOR'),
 ('SUSTENTACION_PROGRAMADA','SUSTENTADO_APROBADO','SECRETARIA'),('SUSTENTACION_PROGRAMADA','SUSTENTADO_APROBADO','JURADO'),
 ('SUSTENTACION_PROGRAMADA','SUSTENTADO_DESAPROBADO','SECRETARIA'),('SUSTENTACION_PROGRAMADA','SUSTENTADO_DESAPROBADO','JURADO'),
 ('SUSTENTADO_APROBADO','CORRECCIONES_FINALES','COORDINADOR'),('SUSTENTADO_APROBADO','VERSION_DEFINITIVA','SECRETARIA'),
 ('CORRECCIONES_FINALES','VERSION_DEFINITIVA','SECRETARIA'),('CORRECCIONES_FINALES','VERSION_DEFINITIVA','COORDINADOR'),
 ('VERSION_DEFINITIVA','CERRADO','SECRETARIA'),('VERSION_DEFINITIVA','CERRADO','COORDINADOR'),
 ('CERRADO','VERSION_DEFINITIVA','AUTORIDAD');                       -- RN-015: reapertura solo con autoridad
INSERT INTO tesis.estados_transicion (desde, hacia, rol_codigo)
SELECT e.codigo, 'RETIRADO', r FROM tesis.estados_expediente e CROSS JOIN unnest(ARRAY['ESTUDIANTE','COORDINADOR']) r
 WHERE NOT e.es_final AND e.codigo NOT IN ('SUSTENTADO_APROBADO','CORRECCIONES_FINALES','VERSION_DEFINITIVA');
INSERT INTO tesis.estados_transicion (desde, hacia, rol_codigo)
SELECT e.codigo, 'ARCHIVADO', r FROM tesis.estados_expediente e CROSS JOIN unnest(ARRAY['COORDINADOR','DIRECTOR']) r
 WHERE e.codigo IN ('PLAN_DESAPROBADO','SUSTENTADO_DESAPROBADO','RETIRADO');

INSERT INTO documental.tipos_documento (codigo, nombre, obligatorio) VALUES
 ('PLAN_TESIS','Plan de tesis',true),('INFORME_FINAL','Informe final',true),('INFORME_ASESOR','Informe del asesor',false),
 ('ANEXO','Anexo',false),('VERSION_DEFINITIVA','Versión definitiva',true),('AUTORIZACION_REPO','Autorización de publicación',false);
INSERT INTO sustentacion.funciones_jurado VALUES ('PRESIDENTE','Presidente'),('SECRETARIO','Secretario'),('VOCAL','Vocal'),('SUPLENTE','Suplente');
INSERT INTO servicio.configuraciones (clave, valor, descripcion) VALUES   -- VERIFICAR con el reglamento oficial de la UNAMBA
 ('jurado.min_miembros','3','Mínimo de jurados titulares que aceptaron'),
 ('calificacion.nota_maxima','20','Escala máxima de calificación'),
 ('calificacion.nota_aprobatoria','11','Nota mínima aprobatoria (confirmar normativa)'),
 ('plazo.revision_dias_habiles','10','Plazo de revisión en días hábiles');

-- ---------------------------------------------------------------------
-- 14. AUTOMATIZACIÓN: timestamps, índices FK, auditoría, histórico inmutable
-- ---------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['institucion.universidades','institucion.facultades','institucion.escuelas','institucion.periodos_academicos',
    'seguridad.usuarios','seguridad.usuario_roles','academico.estudiantes','academico.docentes','academico.lineas_investigacion',
    'tesis.tesis','tesis.expedientes','tesis.asignaciones_asesor','tesis.revisiones','tesis.observaciones','tesis.evaluaciones',
    'tesis.cronogramas','tesis.actividades','documental.documentos','documental.plantillas_documento','documental.repositorio_tesis',
    'sustentacion.designaciones','sustentacion.designacion_integrantes','sustentacion.sustentaciones','sustentacion.actas','servicio.configuraciones']
  LOOP
    EXECUTE format('ALTER TABLE %s ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now()', t);
    EXECUTE format('CREATE TRIGGER trg_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION servicio.fn_set_updated_at()', t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY['institucion.escuelas','seguridad.usuarios','seguridad.roles','seguridad.permisos','seguridad.rol_permisos','seguridad.usuario_roles',
    'academico.estudiantes','academico.docentes','tesis.tesis','tesis.tesistas','tesis.expedientes','tesis.asignaciones_asesor','tesis.revisiones',
    'tesis.observaciones','tesis.respuestas_observacion','tesis.evaluaciones','tesis.dictamenes','documental.documentos','documental.versiones_documento',
    'documental.documentos_generados','documental.plantillas_documento','documental.resoluciones','documental.repositorio_tesis',
    'sustentacion.designaciones','sustentacion.designacion_integrantes','sustentacion.sustentaciones','sustentacion.calificaciones',
    'sustentacion.actas','servicio.configuraciones']
  LOOP
    EXECUTE format('CREATE TRIGGER trg_auditoria AFTER INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION auditoria.fn_auditar()', t);
  END LOOP;

  -- RN-017: historial oficial inmutable
  FOREACH t IN ARRAY ARRAY['tesis.historial_estados','tesis.actuaciones','seguridad.historial_accesos','documental.documentos_generados']
  LOOP
    EXECUTE format('CREATE TRIGGER trg_inmutable BEFORE UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION servicio.fn_inmutable()', t);
  END LOOP;
END $$;

-- Índice automático para toda FK simple sin índice
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT c.conrelid::regclass AS tbl, a.attname AS col FROM pg_constraint c
           JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
           WHERE c.contype = 'f' AND array_length(c.conkey, 1) = 1
             AND c.connamespace::regnamespace::text IN ('institucion','seguridad','academico','tesis','documental','sustentacion','servicio')
             AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %s (%I)', 'ix_' || left(replace(r.tbl::text, '.', '_'), 40) || '_' || left(r.col, 18), r.tbl, r.col);
  END LOOP;
END $$;

ALTER TABLE servicio.notificaciones SET (autovacuum_vacuum_scale_factor = 0.02);
ALTER TABLE seguridad.sesiones SET (autovacuum_vacuum_scale_factor = 0.02);
ALTER TABLE seguridad.historial_accesos SET (autovacuum_vacuum_scale_factor = 0.05);

-- ---------------------------------------------------------------------
-- 15. ROW LEVEL SECURITY (aislamiento por expediente, RBAC + asignación)
-- ---------------------------------------------------------------------
CREATE FUNCTION seguridad.puede_ver_tesis(p_tesis bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
SELECT seguridad.usuario_actual() IS NOT NULL AND (
  EXISTS (SELECT 1 FROM seguridad.usuario_roles ur JOIN seguridad.roles r ON r.id = ur.rol_id JOIN tesis.tesis t ON t.id = p_tesis
          WHERE ur.usuario_id = seguridad.usuario_actual() AND ur.activo AND ur.vigente_desde <= now() AND (ur.vigente_hasta IS NULL OR ur.vigente_hasta > now())
            AND r.codigo IN ('SUPERADMIN','ADMIN','COORDINADOR','DIRECTOR','SECRETARIA','AUTORIDAD') AND (ur.escuela_id IS NULL OR ur.escuela_id = t.escuela_id))
  OR EXISTS (SELECT 1 FROM tesis.tesis t WHERE t.id = p_tesis AND t.creado_por = seguridad.usuario_actual())
  OR EXISTS (SELECT 1 FROM tesis.tesistas ts JOIN academico.estudiantes e ON e.id = ts.estudiante_id WHERE ts.tesis_id = p_tesis AND e.usuario_id = seguridad.usuario_actual())
  OR EXISTS (SELECT 1 FROM tesis.asignaciones_asesor a JOIN academico.docentes d ON d.id = a.docente_id WHERE a.tesis_id = p_tesis AND d.usuario_id = seguridad.usuario_actual() AND a.estado IN ('DESIGNADO','ACEPTADO'))
  OR EXISTS (SELECT 1 FROM tesis.expedientes x JOIN tesis.revisiones rv ON rv.expediente_id = x.id WHERE x.tesis_id = p_tesis AND rv.revisor_id = seguridad.usuario_actual())
  OR EXISTS (SELECT 1 FROM tesis.expedientes x JOIN tesis.evaluaciones ev ON ev.expediente_id = x.id WHERE x.tesis_id = p_tesis AND ev.evaluador_id = seguridad.usuario_actual())
  OR EXISTS (SELECT 1 FROM sustentacion.designaciones dg JOIN sustentacion.designacion_integrantes i ON i.designacion_id = dg.id JOIN academico.docentes d ON d.id = i.docente_id
             WHERE dg.tesis_id = p_tesis AND dg.estado = 'VIGENTE' AND d.usuario_id = seguridad.usuario_actual())) $$;
CREATE FUNCTION seguridad.puede_ver_expediente(p_exp bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS
$$ SELECT seguridad.puede_ver_tesis((SELECT tesis_id FROM tesis.expedientes WHERE id = p_exp)) $$;
CREATE FUNCTION seguridad.puede_ver_documento(p_doc bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS
$$ SELECT seguridad.puede_ver_expediente((SELECT expediente_id FROM documental.documentos WHERE id = p_doc)) $$;
CREATE FUNCTION seguridad.puede_ver_revision(p_rev bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS
$$ SELECT seguridad.puede_ver_expediente((SELECT expediente_id FROM tesis.revisiones WHERE id = p_rev)) $$;

ALTER TABLE tesis.tesis ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_acceso ON tesis.tesis USING (creado_por = seguridad.usuario_actual() OR seguridad.puede_ver_tesis(id)) WITH CHECK (seguridad.usuario_actual() IS NOT NULL);
ALTER TABLE tesis.expedientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_acceso ON tesis.expedientes USING (seguridad.puede_ver_tesis(tesis_id));
ALTER TABLE documental.versiones_documento ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_acceso ON documental.versiones_documento USING (seguridad.puede_ver_documento(documento_id));
ALTER TABLE tesis.observaciones ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_acceso ON tesis.observaciones USING (seguridad.puede_ver_revision(revision_id));
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['documental.documentos','tesis.revisiones','tesis.evaluaciones','tesis.dictamenes','tesis.actuaciones',
                           'tesis.historial_estados','documental.documentos_generados','documental.resoluciones']
  LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY p_acceso ON %s USING (seguridad.puede_ver_expediente(expediente_id))', t);
  END LOOP;
END $$;
-- El dueño de las tablas (migraciones) y sigtesis_job (BYPASSRLS) no se ven afectados.

-- ---------------------------------------------------------------------
-- 16. ROLES DE BASE DE DATOS Y PRIVILEGIOS (mínimo privilegio)
-- ---------------------------------------------------------------------
DO $$
DECLARE r text; s text;
BEGIN
  FOREACH r IN ARRAY ARRAY['sigtesis_app','sigtesis_readonly','sigtesis_auditor'] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN EXECUTE format('CREATE ROLE %I NOLOGIN', r); END IF;
  END LOOP;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sigtesis_job') THEN CREATE ROLE sigtesis_job NOLOGIN BYPASSRLS; END IF;

  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO sigtesis_app, sigtesis_readonly, sigtesis_auditor, sigtesis_job', current_database());

  FOREACH s IN ARRAY ARRAY['institucion','seguridad','academico','tesis','documental','sustentacion','servicio','auditoria'] LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', s);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO sigtesis_app, sigtesis_readonly, sigtesis_auditor, sigtesis_job', s);
    IF s = 'auditoria' THEN
      EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA auditoria TO sigtesis_app, sigtesis_auditor, sigtesis_job';
      EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA auditoria GRANT SELECT ON TABLES TO sigtesis_app, sigtesis_auditor, sigtesis_job';
    ELSE
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO sigtesis_app, sigtesis_job', s);
      EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO sigtesis_app, sigtesis_job', s);
      EXECUTE format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO sigtesis_readonly', s);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sigtesis_app, sigtesis_job', s);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO sigtesis_app, sigtesis_job', s);
    END IF;
  END LOOP;
  EXECUTE 'GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA seguridad, tesis, servicio, sustentacion, institucion, documental TO sigtesis_app, sigtesis_job, sigtesis_readonly';
  EXECUTE 'GRANT EXECUTE ON FUNCTION auditoria.fn_crear_particion(date) TO sigtesis_job';
END $$;

-- Datos sensibles: el readonly nunca ve hashes ni tokens; el app no borra históricos
REVOKE SELECT ON seguridad.usuarios, seguridad.sesiones FROM sigtesis_readonly;
GRANT SELECT (id, email, nombres, apellidos, activo) ON seguridad.usuarios TO sigtesis_readonly;
GRANT SELECT ON seguridad.historial_accesos TO sigtesis_auditor;
REVOKE UPDATE, DELETE ON tesis.historial_estados, tesis.actuaciones, seguridad.historial_accesos, documental.documentos_generados FROM sigtesis_app, sigtesis_job;
REVOKE DELETE ON documental.versiones_documento FROM sigtesis_app, sigtesis_job;
REVOKE EXECUTE ON FUNCTION auditoria.fn_crear_particion(date) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION seguridad.fn_purgar_sesiones() FROM sigtesis_app, sigtesis_readonly;

-- Límites de seguridad y robustez por rol
ALTER ROLE sigtesis_app SET statement_timeout = '30s';
ALTER ROLE sigtesis_app SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE sigtesis_app SET lock_timeout = '10s';
ALTER ROLE sigtesis_readonly SET statement_timeout = '120s';
ALTER ROLE sigtesis_readonly SET default_transaction_read_only = on;

COMMIT;

-- =====================================================================
-- DESPUÉS DE EJECUTAR
-- 1) Crear los usuarios de conexión (con contraseñas fuertes, fuera del repositorio):
--      CREATE ROLE sigtesis_api LOGIN PASSWORD '...' IN ROLE sigtesis_app;
--      CREATE ROLE sigtesis_scheduler LOGIN PASSWORD '...' IN ROLE sigtesis_job;
-- 2) Crear el primer usuario (hash bcrypt compatible con Spring Security):
--      INSERT INTO seguridad.usuarios (email,password_hash,nombres,apellidos)
--      VALUES ('admin@unamba.edu.pe', crypt('CAMBIAR_YA', gen_salt('bf', 12)), 'Admin', 'Sistema');
--      INSERT INTO seguridad.usuario_roles (usuario_id, rol_id) SELECT u.id, r.id FROM seguridad.usuarios u, seguridad.roles r
--      WHERE u.email='admin@unamba.edu.pe' AND r.codigo='SUPERADMIN';
-- 3) En cada transacción del backend: SELECT set_config('app.user_id','<id>',true), set_config('app.ip','<ip>',true);
-- 4) Respaldo:  pg_dump -Fc -d sigtesis -f sigtesis_$(date +%F).dump   |  restaurar: pg_restore -d sigtesis_nueva archivo.dump
--    Recomendado además: WAL archiving / pgBackRest para recuperación a un punto en el tiempo (PITR), TLS en el servidor (ssl=on)
--    y pg_hba.conf con scram-sha-256 únicamente.
-- =====================================================================
