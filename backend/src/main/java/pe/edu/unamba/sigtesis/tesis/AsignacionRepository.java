package pe.edu.unamba.sigtesis.tesis;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;

@Repository
public class AsignacionRepository {

    private final JdbcTemplate jdbc;
    public AsignacionRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Escuela del usuario (coordinador). NULL si no tiene. */
    public Long obtenerEscuelaDelUsuario(Long usuarioId) {
        List<Long> r = jdbc.queryForList(
            "SELECT escuela_id FROM academico.docentes WHERE usuario_id = ?",
            Long.class, usuarioId);
        return r.isEmpty() ? null : r.get(0);
    }

    /** Escuela de la tesis (fuente de verdad para asignaciones). */
    public Long obtenerEscuelaDeTesis(Long tesisId) {
        List<Long> r = jdbc.queryForList(
            "SELECT escuela_id FROM tesis.tesis WHERE id = ? AND eliminado_en IS NULL",
            Long.class, tesisId);
        return r.isEmpty() ? null : r.get(0);
    }

    /** Valida que la tesis pertenezca a la escuela. */
    public boolean tesisPerteneceAEscuela(Long tesisId, Long escuelaId) {
        Integer n = jdbc.queryForObject("""
            SELECT COUNT(*) FROM tesis.tesis
            WHERE id = ? AND escuela_id = ? AND eliminado_en IS NULL
        """, Integer.class, tesisId, escuelaId);
        return n != null && n > 0;
    }

    /** Docentes de la escuela con carga (nombre canónico). */
    public List<Map<String, Object>> listarDocentesPorEscuela(Long escuelaId) {
        return jdbc.queryForList("""
            SELECT
                d.id AS docente_id,
                u.nombres || ' ' || u.apellidos AS nombre,
                u.email,
                COALESCE(d.categoria, 'Sin categoría') AS categoria,
                d.max_tesis_asesor AS max_tesis,
                COUNT(a.id) FILTER (WHERE a.estado IN ('DESIGNADO','ACEPTADO')) AS tesis_asignadas
            FROM academico.docentes d
            JOIN seguridad.usuarios u ON u.id = d.usuario_id
            LEFT JOIN tesis.asignaciones_asesor a
                   ON a.docente_id = d.id AND a.estado IN ('DESIGNADO','ACEPTADO')
            WHERE d.escuela_id = ? AND u.activo = true
            GROUP BY d.id, u.nombres, u.apellidos, u.email, d.categoria, d.max_tesis_asesor
            ORDER BY tesis_asignadas ASC, u.apellidos ASC
        """, escuelaId);
    }

    /** Alias de compatibilidad (el Service viejo usaba este nombre). */
    public List<Map<String, Object>> listarDocentesConCarga(Long escuelaId) {
        return listarDocentesPorEscuela(escuelaId);
    }

    /** Docente + cupo actual (validación en capa de servicio). */
    public Map<String, Object> buscarDocenteConCupo(Long docenteId, Long escuelaId) {
        List<Map<String, Object>> r = jdbc.queryForList("""
            SELECT d.id, d.max_tesis_asesor,
                   COUNT(a.id) FILTER (WHERE a.estado IN ('DESIGNADO','ACEPTADO')) AS actuales
            FROM academico.docentes d
            LEFT JOIN tesis.asignaciones_asesor a
                   ON a.docente_id = d.id AND a.estado IN ('DESIGNADO','ACEPTADO')
            WHERE d.id = ? AND d.escuela_id = ?
            GROUP BY d.id, d.max_tesis_asesor
        """, docenteId, escuelaId);
        return r.isEmpty() ? null : r.get(0);
    }

    /** Tesis de la escuela SIN asesor vigente (flujo docente←tesis). */
    public List<Map<String, Object>> listarTesisSinAsesor(Long escuelaId) {
        return jdbc.queryForList("""
            SELECT t.id AS tesis_id, t.codigo, t.titulo,
                   e.estado_codigo AS estado,
                   COALESCE(u.nombres || ' ' || u.apellidos, 'Sin tesista') AS alumno
            FROM tesis.tesis t
            JOIN tesis.expedientes e ON e.tesis_id = t.id
            LEFT JOIN tesis.tesistas ts ON ts.tesis_id = t.id AND ts.es_principal AND ts.activo
            LEFT JOIN academico.estudiantes est ON est.id = ts.estudiante_id
            LEFT JOIN seguridad.usuarios u ON u.id = est.usuario_id
            WHERE t.escuela_id = ?
              AND t.eliminado_en IS NULL
              AND NOT EXISTS (
                  SELECT 1 FROM tesis.asignaciones_asesor a
                  WHERE a.tesis_id = t.id AND a.estado IN ('DESIGNADO','ACEPTADO'))
            ORDER BY t.codigo DESC
        """, escuelaId);
    }

    /** RN-017: marca vigentes como REEMPLAZADO (NUNCA DELETE físico). */
    public int marcarAsignacionesVigentesComoReemplazadas(Long tesisId, String motivo) {
        return jdbc.update("""
            UPDATE tesis.asignaciones_asesor
            SET estado = 'REEMPLAZADO', vigente_hasta = CURRENT_DATE, motivo_fin = ?
            WHERE tesis_id = ? AND estado IN ('PROPUESTO','DESIGNADO','ACEPTADO')
        """, motivo, tesisId);
    }

    /** Inserta nueva designación (el trigger fn_carga_asesor valida cupo en BD). */
    public void insertarDesignacion(Long tesisId, Long docenteId, Long designadoPor) {
        jdbc.update("""
            INSERT INTO tesis.asignaciones_asesor
                (tesis_id, docente_id, estado, designado_por, vigente_desde)
            VALUES (?, ?, 'DESIGNADO', ?, CURRENT_DATE)
        """, tesisId, docenteId, designadoPor);
    }

    public void registrarActuacion(Long tesisId, Long usuarioId, String descripcion) {
        jdbc.update("""
            INSERT INTO tesis.actuaciones (expediente_id, tipo, descripcion, usuario_id)
            SELECT e.id, 'ASIGNACION_ASESOR', ?, ? FROM tesis.expedientes e WHERE e.tesis_id = ?
        """, descripcion, usuarioId, tesisId);
    }

    public void notificarAsesor(Long docenteId, Long tesisId, Long coordinadorId) {
        jdbc.update("""
            INSERT INTO servicio.notificaciones
                (usuario_id, expediente_id, tipo, titulo, mensaje, canal)
            SELECT d.usuario_id, e.id, 'ASESOR_ASIGNADO', 'Nueva tesis asignada',
                   'El coordinador ' || cu.nombres || ' ' || cu.apellidos ||
                   ' le ha designado la tesis ' || t.codigo || '. Revise el expediente.', 'APP'
            FROM academico.docentes d
            JOIN tesis.tesis t ON t.id = ?
            JOIN tesis.expedientes e ON e.tesis_id = t.id
            JOIN seguridad.usuarios cu ON cu.id = ?
            WHERE d.id = ?
        """, tesisId, coordinadorId, docenteId);
    }
}