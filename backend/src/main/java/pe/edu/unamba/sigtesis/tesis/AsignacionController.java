package pe.edu.unamba.sigtesis.tesis;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.security.UserPrincipal;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/asignaciones")
public class AsignacionController {

    private static final Logger log = LoggerFactory.getLogger(AsignacionController.class);
    private final JdbcTemplate jdbc;

    public AsignacionController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/docentes-todos")
    public ResponseEntity<?> listarDocentes(
            @RequestParam(required = false) Long tesisId,
            @AuthenticationPrincipal UserPrincipal user) {

        // 1. null-check EXPLÍCITO (evita NPE → 500)
        if (user == null || user.id() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                "error", "Sesión no válida. El token no contiene usuario. Cierra sesión y vuelve a entrar."));
        }

        try {
            Long escuelaId = resolverEscuela(tesisId, user.id());
            if (escuelaId == null) {
                // 2. NO es 500: es problema de datos → 400 con instrucción clara
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "El coordinador (id=" + user.id() + ") no tiene escuela asignada. " +
                    "Ejecutar: UPDATE seguridad.usuario_roles SET escuela_id=(SELECT id FROM institucion.escuelas WHERE codigo='INF') WHERE usuario_id=" + user.id() + " AND activo;"));
            }

            List<Map<String, Object>> docentes = jdbc.queryForList("""
                SELECT d.id AS docente_id,
                    u.nombres || ' ' || u.apellidos AS nombre,
                    u.email::text AS email,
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

            log.info("docentes-todos: user={}, escuela={}, resultados={}", user.id(), escuelaId, docentes.size());
            return ResponseEntity.ok(docentes);

        } catch (Exception e) {
            log.error("FALLO docentes-todos user={}", user.id(), e);   // ← stacktrace COMPLETO en logs
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                "error", e.getClass().getSimpleName() + ": " + e.getMessage()));
        }
    }

    @GetMapping("/tesis-sin-asesor")
    @PreAuthorize("hasAnyRole('COORDINADOR','DIRECTOR','SUPERADMIN','ADMIN')")
    public ResponseEntity<?> listarTesisSinAsesor(@AuthenticationPrincipal UserPrincipal user) {
        try {
            Long escuelaId = resolverEscuela(null, user.id());
            if (escuelaId == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Coordinador sin escuela asignada"));
            }
            List<Map<String, Object>> tesis = jdbc.queryForList("""
                SELECT t.id AS tesis_id, t.codigo, t.titulo,
                       e.estado_codigo AS estado,
                       COALESCE(u.nombres || ' ' || u.apellidos, 'Sin tesista') AS alumno
                FROM tesis.tesis t
                JOIN tesis.expedientes e ON e.tesis_id = t.id
                LEFT JOIN tesis.tesistas ts ON ts.tesis_id = t.id AND ts.es_principal AND ts.activo
                LEFT JOIN academico.estudiantes est ON est.id = ts.estudiante_id
                LEFT JOIN seguridad.usuarios u ON u.id = est.usuario_id
                WHERE t.escuela_id = ? AND t.eliminado_en IS NULL
                  AND NOT EXISTS (SELECT 1 FROM tesis.asignaciones_asesor a
                                  WHERE a.tesis_id = t.id AND a.estado IN ('DESIGNADO','ACEPTADO'))
                ORDER BY t.codigo DESC
            """, escuelaId);
            return ResponseEntity.ok(tesis);
        } catch (Exception e) {
            log.error("Error listando tesis sin asesor", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Error interno del servidor"));
        }
    }

    @PostMapping("/tesis/{tesisId}/asesor")
    @PreAuthorize("hasAnyRole('COORDINADOR','DIRECTOR','SUPERADMIN')")
    @Transactional
    public ResponseEntity<?> asignarAsesor(
            @PathVariable Long tesisId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal user) {

        Object raw = body.get("docenteId");
        if (raw == null) return ResponseEntity.badRequest().body(Map.of("error", "docenteId es obligatorio"));
        
        Long docenteId;
        try {
            docenteId = ((Number) raw).longValue();
        } catch (ClassCastException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "docenteId debe ser un número"));
        }
        
        String motivo = body.get("motivo") != null ? body.get("motivo").toString() : null;

        try {
            // ✅ CORRECCIÓN 1: Usar queryForObject en lugar de execute para set_config
            jdbc.queryForObject("SELECT set_config('app.user_id', ?, true)", String.class, user.id().toString());

            List<Long> esc = jdbc.queryForList(
                "SELECT escuela_id FROM tesis.tesis WHERE id = ? AND eliminado_en IS NULL",
                Long.class, tesisId);
            if (esc.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "La tesis no existe o fue eliminada"));
            }
            Long escuelaTesis = esc.get(0);

            List<Map<String, Object>> doc = jdbc.queryForList("""
                SELECT d.max_tesis_asesor,
                       COUNT(a.id) FILTER (WHERE a.estado IN ('DESIGNADO','ACEPTADO')) AS actuales
                FROM academico.docentes d
                LEFT JOIN tesis.asignaciones_asesor a
                       ON a.docente_id = d.id AND a.estado IN ('DESIGNADO','ACEPTADO')
                WHERE d.id = ? AND d.escuela_id = ?
                GROUP BY d.max_tesis_asesor
            """, docenteId, escuelaTesis);
            
            if (doc.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Docente no pertenece a la escuela de la tesis"));
            }
            
            int max = ((Number) doc.get(0).get("max_tesis_asesor")).intValue();
            int act = ((Number) doc.get(0).get("actuales")).intValue();
            
            if (act >= max) {
                return ResponseEntity.badRequest().body(Map.of("error",
                    String.format("El docente alcanzó su carga máxima de asesoría (%d/%d)", act, max)));
            }

            int reemplazadas = jdbc.update("""
                UPDATE tesis.asignaciones_asesor
                SET estado = 'REEMPLAZADO', vigente_hasta = CURRENT_DATE, motivo_fin = ?
                WHERE tesis_id = ? AND estado IN ('PROPUESTO','DESIGNADO','ACEPTADO')
            """, motivo != null ? "Reasignación: " + motivo : "Reasignación por coordinador", tesisId);

            jdbc.update("""
                INSERT INTO tesis.asignaciones_asesor
                    (tesis_id, docente_id, estado, designado_por, vigente_desde)
                VALUES (?, ?, 'DESIGNADO', ?, CURRENT_DATE)
            """, tesisId, docenteId, user.id());

            jdbc.update("""
                INSERT INTO tesis.actuaciones (expediente_id, tipo, descripcion, usuario_id)
                SELECT e.id, 'ASIGNACION_ASESOR', ?, ? FROM tesis.expedientes e WHERE e.tesis_id = ?
            """, (reemplazadas > 0 ? "Reasignó" : "Asignó") + " asesor (docente_id=" + docenteId + ")",
                user.id(), tesisId);

            jdbc.update("""
                INSERT INTO servicio.notificaciones
                    (usuario_id, expediente_id, tipo, titulo, mensaje, canal)
                SELECT d.usuario_id, e.id, 'ASESOR_ASIGNADO', 'Nueva tesis asignada',
                       'El coordinador le ha designado la tesis ' || t.codigo || '. Revise el expediente.', 'APP'
                FROM academico.docentes d
                JOIN tesis.tesis t ON t.id = ?
                JOIN tesis.expedientes e ON e.tesis_id = t.id
                WHERE d.id = ?
            """, tesisId, docenteId);

            log.info("Asesor asignado: tesisId={}, docenteId={}, reemplazadas={}", tesisId, docenteId, reemplazadas);
            
            return ResponseEntity.ok(Map.of(
                "message", "Asesor asignado correctamente",
                "estado", "DESIGNADO", 
                "reemplazadas", reemplazadas));

        } catch (Exception e) {
            log.error("Error asignando asesor", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Error interno: " + e.getMessage()));
        }
    }

    private Long resolverEscuela(Long tesisId, Long usuarioId) {
        if (usuarioId == null) return null;
        if (tesisId != null) {
            List<Long> r = jdbc.queryForList(
                "SELECT escuela_id FROM tesis.tesis WHERE id = ? AND escuela_id IS NOT NULL",
                Long.class, tesisId);
            if (!r.isEmpty()) return r.get(0);
        }
        List<Long> roles = jdbc.queryForList(
            "SELECT ur.escuela_id FROM seguridad.usuario_roles ur " +
            "JOIN seguridad.roles r ON r.id = ur.rol_id " +
            "WHERE ur.usuario_id = ? AND ur.activo AND ur.escuela_id IS NOT NULL " +
            "AND r.codigo IN ('COORDINADOR','DIRECTOR','SUPERADMIN','ADMIN') " +
            "ORDER BY ur.vigente_desde DESC LIMIT 1",
            Long.class, usuarioId);
        if (!roles.isEmpty()) return roles.get(0);
        List<Long> doc = jdbc.queryForList(
            "SELECT escuela_id FROM academico.docentes WHERE usuario_id = ? AND escuela_id IS NOT NULL",
            Long.class, usuarioId);
        return doc.isEmpty() ? null : doc.get(0);
    }
}