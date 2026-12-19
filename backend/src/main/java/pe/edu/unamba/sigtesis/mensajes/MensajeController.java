package pe.edu.unamba.sigtesis.mensajes;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.security.UserPrincipal;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/mensajes")
public class MensajeController {

    private static final Logger log = LoggerFactory.getLogger(MensajeController.class);
    private final JdbcTemplate jdbc;

    public MensajeController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * GET /api/v1/mensajes/recibidos
     * Mensajes donde el usuario actual es DESTINATARIO (para el panel del asesor).
     */
    @GetMapping("/recibidos")
    public ResponseEntity<?> mensajesRecibidos(@AuthenticationPrincipal UserPrincipal user) {
        try {
            List<Map<String, Object>> items = jdbc.queryForList("""
                SELECT m.id, m.tesis_id, m.asunto, m.contenido, m.leido,
                    to_char(m.creado_en, 'DD/MM/YYYY HH24:MI') AS creada_en,
                    t.codigo AS tesis_codigo, t.titulo AS tesis_titulo,
                    u.nombres || ' ' || u.apellidos AS remitente,
                    u.email AS remitente_email
                FROM servicio.mensajes m
                JOIN tesis.tesis t ON t.id = m.tesis_id
                JOIN seguridad.usuarios u ON u.id = m.remitente_id
                WHERE m.destinatario_id = ?
                ORDER BY m.leido ASC, m.creado_en DESC
                LIMIT 50
            """, user.id());

            long noLeidos = items.stream()
                .filter(m -> Boolean.FALSE.equals(m.get("leido"))).count();

            return ResponseEntity.ok(Map.of(
                "total", items.size(),
                "noLeidos", noLeidos,
                "items", items));
        } catch (Exception e) {
            log.error("Error cargando mensajes recibidos", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * GET /api/v1/mensajes/asesor
     * Alias de /recibidos (para compatibilidad con el frontend).
     */
    /**
 * GET /api/v1/mensajes/asesor
 * ⚠️ Devuelve ARRAY directo (el frontend hace data.map()).
 */
    @GetMapping("/asesor")
    public ResponseEntity<?> mensajesAsesor(@AuthenticationPrincipal UserPrincipal user) {
        try {
            List<Map<String, Object>> items = jdbc.queryForList("""
                SELECT m.id, m.asunto, m.contenido, m.leido,
                    to_char(m.creado_en, 'DD/MM/YYYY HH24:MI') AS creada_en,
                    t.codigo AS tesis_codigo, t.titulo AS tesis_titulo,
                    u.nombres || ' ' || u.apellidos AS remitente,
                    u.email AS remitente_email
                FROM servicio.mensajes m
                JOIN tesis.tesis t ON t.id = m.tesis_id
                JOIN seguridad.usuarios u ON u.id = m.remitente_id
                WHERE m.destinatario_id = ?
                ORDER BY m.leido ASC, m.creado_en DESC
                LIMIT 50
            """, user.id());
            return ResponseEntity.ok(items);   // ← ARRAY, no objeto
        } catch (Exception e) {
            log.error("Error cargando mensajes del asesor", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(List.of());   // ← array vacío en error, nunca objeto
        }
    }

    /**
     * GET /api/v1/mensajes/enviados
     * Mensajes donde el usuario actual es REMITENTE.
     */
    @GetMapping("/enviados")
    public ResponseEntity<?> mensajesEnviados(@AuthenticationPrincipal UserPrincipal user) {
        try {
            List<Map<String, Object>> items = jdbc.queryForList("""
                SELECT m.id, m.asunto, m.contenido,
                       to_char(m.creado_en, 'DD/MM/YYYY HH24:MI') AS creada_en,
                       t.codigo AS tesis_codigo,
                       u.nombres || ' ' || u.apellidos AS destinatario
                FROM servicio.mensajes m
                JOIN tesis.tesis t ON t.id = m.tesis_id
                JOIN seguridad.usuarios u ON u.id = m.destinatario_id
                WHERE m.remitente_id = ?
                ORDER BY m.creado_en DESC
                LIMIT 50
            """, user.id());

            return ResponseEntity.ok(Map.of("total", items.size(), "items", items));
        } catch (Exception e) {
            log.error("Error cargando mensajes enviados", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * GET /api/v1/mensajes/tesis/{tesisId}
     * Hilo completo de mensajes de una tesis (remitente o destinatario).
     */
    @GetMapping("/tesis/{tesisId}")
    public ResponseEntity<?> mensajesTesis(@PathVariable Long tesisId,
                                           @AuthenticationPrincipal UserPrincipal user) {
        try {
            List<Map<String, Object>> items = jdbc.queryForList("""
                SELECT m.id, m.contenido, m.asunto, m.leido,
                       to_char(m.creado_en, 'DD/MM/YYYY HH24:MI') AS creada_en,
                       m.remitente_id,
                       u.nombres || ' ' || u.apellidos AS remitente,
                       CASE WHEN m.remitente_id = ? THEN true ELSE false END AS soy_yo
                FROM servicio.mensajes m
                JOIN seguridad.usuarios u ON u.id = m.remitente_id
                WHERE m.tesis_id = ?
                  AND (m.remitente_id = ? OR m.destinatario_id = ?)
                ORDER BY m.creado_en ASC
            """, user.id(), tesisId, user.id(), user.id());

            return ResponseEntity.ok(items);
        } catch (Exception e) {
            log.error("Error cargando mensajes de tesis", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * POST /api/v1/mensajes/tesis/{tesisId}
     * Enviar mensaje (alumno → asesor, o asesor → alumno).
     */
    @PostMapping("/tesis/{tesisId}")
    @Transactional
    public ResponseEntity<?> enviarMensaje(@PathVariable Long tesisId,
                                           @RequestBody Map<String, String> body,
                                           @AuthenticationPrincipal UserPrincipal user) {
        String contenido = body.get("mensaje");
        if (contenido == null || contenido.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "El mensaje no puede estar vacío"));
        }
        if (contenido.length() > 5000) {
            return ResponseEntity.badRequest().body(Map.of("error", "Mensaje demasiado largo (máx 5000 caracteres)"));
        }

        try {
            // Determinar destinatario:
            // Si el que envía es el asesor → destinatario = tesista principal
            // Si el que envía es el tesista → destinatario = asesor vigente
            Long destinatarioId = null;

            // 1. Verificar si el usuario es asesor de esta tesis
            List<Long> esAsesor = jdbc.queryForList("""
                SELECT d.usuario_id
                FROM tesis.asignaciones_asesor a
                JOIN academico.docentes d ON d.id = a.docente_id
                WHERE a.tesis_id = ? AND a.estado IN ('DESIGNADO','ACEPTADO')
                  AND d.usuario_id = ?
                LIMIT 1
            """, Long.class, tesisId, user.id());

            if (!esAsesor.isEmpty()) {
                // Es asesor → enviar al tesista principal
                destinatarioId = jdbc.queryForObject("""
                    SELECT u.id
                    FROM tesis.tesistas ts
                    JOIN academico.estudiantes est ON est.id = ts.estudiante_id
                    JOIN seguridad.usuarios u ON u.id = est.usuario_id
                    WHERE ts.tesis_id = ? AND ts.es_principal = true AND ts.activo = true
                    LIMIT 1
                """, Long.class, tesisId);
            } else {
                // Es tesista → enviar al asesor vigente
                List<Long> asesor = jdbc.queryForList("""
                    SELECT d.usuario_id
                    FROM tesis.asignaciones_asesor a
                    JOIN academico.docentes d ON d.id = a.docente_id
                    WHERE a.tesis_id = ? AND a.estado IN ('DESIGNADO','ACEPTADO')
                    LIMIT 1
                """, Long.class, tesisId);
                if (!asesor.isEmpty()) {
                    destinatarioId = asesor.get(0);
                }
            }

            if (destinatarioId == null) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "No se pudo determinar el destinatario. " +
                    "La tesis debe tener un asesor designado y un tesista principal."));
            }

            // Insertar mensaje
            jdbc.update("""
                INSERT INTO servicio.mensajes (tesis_id, remitente_id, destinatario_id, asunto, contenido)
                VALUES (?, ?, ?, ?, ?)
            """, tesisId, user.id(), destinatarioId,
                body.getOrDefault("asunto", "Mensaje sobre tesis"),
                contenido.trim());

            // Notificación push al destinatario
            jdbc.update("""
                INSERT INTO servicio.notificaciones
                    (usuario_id, expediente_id, tipo, titulo, mensaje, canal)
                SELECT ?, e.id, 'MENSAJE_NUEVO', 'Nuevo mensaje de tesis',
                       'Tienes un mensaje nuevo en la tesis ' || t.codigo || '.', 'APP'
                FROM tesis.tesis t
                JOIN tesis.expedientes e ON e.tesis_id = t.id
                WHERE t.id = ?
            """, destinatarioId, tesisId);

            return ResponseEntity.ok(Map.of("message", "Mensaje enviado correctamente"));
        } catch (Exception e) {
            log.error("Error enviando mensaje", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * POST /api/v1/mensajes/{id}/leer
     * Marcar un mensaje como leído.
     */
    @PostMapping("/{id}/leer")
    public ResponseEntity<?> marcarLeido(@PathVariable Long id,
                                         @AuthenticationPrincipal UserPrincipal user) {
        int n = jdbc.update("""
            UPDATE servicio.mensajes SET leido = true, leido_en = now()
            WHERE id = ? AND destinatario_id = ? AND leido = false
        """, id, user.id());
        return n > 0
            ? ResponseEntity.ok(Map.of("message", "Leído"))
            : ResponseEntity.notFound().build();
    }

    /**
     * POST /api/v1/mensajes/leer-todos
     * Marcar todos los mensajes recibidos como leídos.
     */
    @PostMapping("/leer-todos")
    public ResponseEntity<?> leerTodos(@AuthenticationPrincipal UserPrincipal user) {
        int n = jdbc.update("""
            UPDATE servicio.mensajes SET leido = true, leido_en = now()
            WHERE destinatario_id = ? AND leido = false
        """, user.id());
        return ResponseEntity.ok(Map.of("message", n + " mensajes marcados como leídos"));
    }

    /**
     * GET /api/v1/mensajes/no-leidos
     * Contador para el badge de la campana (compatibilidad con useNotificaciones).
     */
    @GetMapping("/no-leidos")
    public Map<String, Object> noLeidos(@AuthenticationPrincipal UserPrincipal user) {
        Integer total = jdbc.queryForObject(
            "SELECT COUNT(*) FROM servicio.notificaciones WHERE usuario_id = ? AND leida_en IS NULL",
            Integer.class, user.id());
        List<Map<String, Object>> items = jdbc.queryForList("""
            SELECT id, titulo, mensaje, tipo,
                   to_char(creada_en, 'DD/MM/YYYY HH24:MI') AS creada_en
            FROM servicio.notificaciones
            WHERE usuario_id = ? AND leida_en IS NULL
            ORDER BY creada_en DESC LIMIT 10
        """, user.id());
        return Map.of("total", total != null ? total : 0, "items", items);
    }
}