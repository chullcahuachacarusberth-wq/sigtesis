package pe.edu.unamba.sigtesis.documental;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/documentos")
public class DocumentoAsesorController {

    private final JdbcTemplate jdbc;

    public DocumentoAsesorController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/tesis/{tesisId}")
    public List<Map<String, Object>> listarDocumentos(@PathVariable Long tesisId) {
        return jdbc.queryForList("""
            SELECT v.id, CAST(d.titulo AS text) as nombre, CAST(v.ruta_almacenamiento AS text) as ruta,
                   CAST(TO_CHAR(v.subido_en, 'DD/MM/YYYY') AS text) as fecha
            FROM documental.documentos d
            JOIN documental.versiones_documento v ON d.id = v.documento_id
            WHERE d.expediente_id = (SELECT id FROM tesis.expedientes WHERE tesis_id = ?)
        """, tesisId);
    }
}