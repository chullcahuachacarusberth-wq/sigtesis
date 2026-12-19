package pe.edu.unamba.sigtesis.tesis;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.unamba.sigtesis.security.UserPrincipal;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/asesor")
public class AsesorController {

    private final JdbcTemplate jdbcTemplate;

    public AsesorController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/tesis")
    public List<Map<String, Object>> obtenerMisTesis(@AuthenticationPrincipal UserPrincipal user) {
        String sql = """
            SELECT DISTINCT
                t.id as tesisid,
                e.id as id_expediente,
                CAST(t.codigo AS text) as codigo,
                CAST(t.titulo AS text) as titulo,
                COALESCE(CAST(e.estado_codigo AS text), 'BORRADOR') as estado,
                COALESCE(CAST(u.nombres || ' ' || u.apellidos AS text), 'Sin alumno') as alumno,
                (SELECT CAST(v.ruta_almacenamiento AS text) 
                 FROM documental.documentos d 
                 JOIN documental.versiones_documento v ON d.id = v.documento_id 
                 WHERE d.expediente_id = e.id LIMIT 1) as rutapdf
            FROM tesis.asignaciones_asesor a
            JOIN academico.docentes doc ON a.docente_id = doc.id
            JOIN tesis.tesis t ON a.tesis_id = t.id
            LEFT JOIN tesis.expedientes e ON t.id = e.tesis_id
            LEFT JOIN tesis.tesistas ts ON t.id = ts.tesis_id AND ts.activo = true
            LEFT JOIN academico.estudiantes est ON ts.estudiante_id = est.id
            LEFT JOIN seguridad.usuarios u ON est.usuario_id = u.id
            WHERE doc.usuario_id = ?  -- Búsqueda por ID de usuario
            AND a.estado IN ('DESIGNADO', 'ACEPTADO')
        """;
        return jdbcTemplate.queryForList(sql, user.id());
    }
}