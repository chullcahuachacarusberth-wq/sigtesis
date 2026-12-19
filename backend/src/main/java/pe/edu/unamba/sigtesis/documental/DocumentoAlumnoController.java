package pe.edu.unamba.sigtesis.documental;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.security.UserPrincipal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/documentos/alumno")
public class DocumentoAlumnoController {

    private final JdbcTemplate jdbc;

    public DocumentoAlumnoController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Listar documentos subidos por el alumno
    @GetMapping("/mis-documentos")
    public List<Map<String, Object>> listarMisDocumentos(@AuthenticationPrincipal UserPrincipal user) {
        return jdbc.queryForList("""
            SELECT v.id, CAST(d.titulo AS text) as nombre, CAST(v.ruta_almacenamiento AS text) as ruta,
                   CAST(TO_CHAR(v.subido_en, 'DD/MM/YYYY') AS text) as fecha
            FROM documental.documentos d
            JOIN documental.versiones_documento v ON d.id = v.documento_id
            WHERE d.expediente_id = (
                SELECT e.id FROM tesis.expedientes e
                JOIN tesis.tesistas ts ON e.tesis_id = ts.tesis_id
                JOIN academico.estudiantes est ON ts.estudiante_id = est.id
                WHERE est.usuario_id = ? LIMIT 1
            )
        """, user.id());
    }
}