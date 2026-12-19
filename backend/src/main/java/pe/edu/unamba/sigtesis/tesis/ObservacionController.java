package pe.edu.unamba.sigtesis.tesis;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/observaciones")
public class ObservacionController {

    private final JdbcTemplate jdbc;

    public ObservacionController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Obtener observaciones de un expediente
    @GetMapping("/expediente/{expedienteId}")
    public List<Map<String, Object>> obtenerObservaciones(@PathVariable Long expedienteId) {
        String sql = """
            SELECT o.id, CAST(o.seccion AS text) as seccion, CAST(o.descripcion AS text) as descripcion, 
                   CAST(o.estado AS text) as estado, u.nombres || ' ' || u.apellidos as autor,
                   TO_CHAR(o.created_at, 'DD/MM/YYYY') as fecha
            FROM tesis.observaciones o
            JOIN tesis.revisiones r ON o.revision_id = r.id
            JOIN seguridad.usuarios u ON o.responsable_id = u.id
            WHERE r.expediente_id = ?
            ORDER BY o.created_at DESC
        """;
        return jdbc.queryForList(sql, expedienteId);
    }

    // Crear una nueva observación
    @PostMapping
    public void crearObservacion(@RequestBody Map<String, Object> body) {
        Long expedienteId = Long.valueOf(body.get("expedienteId").toString());
        Long usuarioId = Long.valueOf(body.get("usuarioId").toString());
        String seccion = body.get("seccion").toString();
        String descripcion = body.get("descripcion").toString();

        // 1. Crear la revisión (si no existe una activa para este expediente)
        // Nota: Para simplificar, crearemos una revisión nueva cada vez.
        Long revisionId = jdbc.queryForObject(
            "INSERT INTO tesis.revisiones (expediente_id, version_id, revisor_id, tipo) " +
            "VALUES (?, (SELECT id FROM documental.versiones_documento LIMIT 1), ?, 'ACADEMICA') RETURNING id",
            Long.class, expedienteId, usuarioId
        );

        // 2. Crear la observación
        jdbc.update("INSERT INTO tesis.observaciones (revision_id, seccion, descripcion, estado, responsable_id) " +
                    "VALUES (?, ?, ?, 'PENDIENTE', ?)", revisionId, seccion, descripcion, usuarioId);
    }
}