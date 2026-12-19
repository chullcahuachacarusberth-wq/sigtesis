package pe.edu.unamba.sigtesis.tesis;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.unamba.sigtesis.security.UserPrincipal;
import pe.edu.unamba.sigtesis.shared.ApiException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/coordinador")
public class CoordinadorController {

    private final JdbcTemplate jdbc;

    public CoordinadorController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // 🔥 Helper: obtiene la escuela del coordinador logueado
    private Long getEscuelaId(Long usuarioId) {
        try {
            return jdbc.queryForObject(
                "SELECT escuela_id FROM academico.docentes WHERE usuario_id = ?",
                Long.class, usuarioId);
        } catch (Exception e) {
            throw new ApiException(404, "El coordinador no tiene una escuela asignada.");
        }
    }

    @GetMapping("/tesis-escuela")
    public List<Map<String, Object>> listarTesisEscuela(@AuthenticationPrincipal UserPrincipal user) {
        Long escuelaId = getEscuelaId(user.id());
        
        String sql = """
            SELECT 
                t.id as tesis_id,
                CAST(t.codigo AS text) as codigo,
                CAST(t.titulo AS text) as titulo,
                CAST(e.estado_codigo AS text) as estado,
                COALESCE(CAST(u.nombres || ' ' || u.apellidos AS text), 'Sin alumno') as alumno,
                COALESCE(CAST(u.email AS text), '') as email_alumno
            FROM tesis.tesis t
            LEFT JOIN tesis.expedientes e ON t.id = e.tesis_id
            LEFT JOIN tesis.tesistas ts ON t.id = ts.tesis_id
            LEFT JOIN academico.estudiantes est ON ts.estudiante_id = est.id
            LEFT JOIN seguridad.usuarios u ON est.usuario_id = u.id
            WHERE t.escuela_id = ?
            ORDER BY t.id DESC
        """;
        return jdbc.queryForList(sql, escuelaId);
    }

    @GetMapping("/docentes-detalle")
    public List<Map<String, Object>> listarDocentesDetalle(@AuthenticationPrincipal UserPrincipal user) {
        Long escuelaId = getEscuelaId(user.id());

        String sql = """
            SELECT 
                d.id as docente_id,
                CAST(u.nombres || ' ' || u.apellidos AS text) as nombre,
                CAST(u.email AS text) as email,
                CAST(COALESCE(d.categoria, 'Docente') AS text) as categoria,
                CAST(COALESCE(d.max_tesis_asesor, 5) AS text) as max_tesis,
                (SELECT COUNT(*) FROM tesis.asignaciones_asesor a WHERE a.docente_id = d.id AND a.estado IN ('DESIGNADO', 'ACEPTADO')) as tesis_asignadas
            FROM academico.docentes d
            JOIN seguridad.usuarios u ON d.usuario_id = u.id
            WHERE d.escuela_id = ?
            ORDER BY u.apellidos ASC
        """;
        return jdbc.queryForList(sql, escuelaId);
    }
}