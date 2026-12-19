package pe.edu.unamba.sigtesis.sustentacion;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.shared.ApiException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/sustentacion")
public class SustentacionController {

    private final JdbcTemplate jdbc;

    public SustentacionController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // 1. LISTAR DOCENTES DISPONIBLES (EXCLUYE AL ASESOR)
    @GetMapping("/docentes/{tesisId}")
    public List<Map<String, Object>> listarDocentes(@PathVariable Long tesisId) {
        String sql = """
            SELECT d.id as docente_id, CAST(u.nombres || ' ' || u.apellidos AS text) as nombre
            FROM academico.docentes d
            JOIN seguridad.usuarios u ON d.usuario_id = u.id
            WHERE d.id NOT IN (SELECT docente_id FROM tesis.asignaciones_asesor WHERE tesis_id = ?)
        """;
        return jdbc.queryForList(sql, tesisId);
    }

    // 2. ASIGNAR JURADOS
    @PostMapping("/jurados/{tesisId}")
    @Transactional
    public void asignarJurados(@PathVariable Long tesisId, @RequestBody List<Map<String, String>> jurados) {
        Long designacionId = jdbc.queryForObject(
            "INSERT INTO sustentacion.designaciones (tesis_id, estado) VALUES (?, 'VIGENTE') RETURNING id", Long.class, tesisId);

        for (Map<String, String> j : jurados) {
            jdbc.update("INSERT INTO sustentacion.designacion_integrantes (designacion_id, docente_id, funcion_codigo, aceptacion) VALUES (?, ?, ?, 'ACEPTADA')",
                designacionId, Long.valueOf(j.get("docenteId")), j.get("funcion"));
        }
    }

    // 3. OBTENER JURADOS ASIGNADOS
    @GetMapping("/jurados/{tesisId}")
    public List<Map<String, Object>> obtenerJurados(@PathVariable Long tesisId) {
        String sql = """
            SELECT i.id as integrante_id, CAST(u.nombres || ' ' || u.apellidos AS text) as nombre, CAST(i.funcion_codigo AS text) as funcion
            FROM sustentacion.designacion_integrantes i
            JOIN sustentacion.designaciones d ON i.designacion_id = d.id
            JOIN academico.docentes doc ON i.docente_id = doc.id
            JOIN seguridad.usuarios u ON doc.usuario_id = u.id
            WHERE d.tesis_id = ? AND d.estado = 'VIGENTE'
        """;
        return jdbc.queryForList(sql, tesisId);
    }

    // 4. PROGRAMAR SUSTENTACIÓN
    @PostMapping("/programar/{tesisId}")
    @Transactional
    public void programar(@PathVariable Long tesisId, @RequestBody Map<String, String> body) {
        Long designacionId = jdbc.queryForObject("SELECT id FROM sustentacion.designaciones WHERE tesis_id = ? LIMIT 1", Long.class, tesisId);
        
        jdbc.update("INSERT INTO sustentacion.sustentaciones (tesis_id, designacion_id, fecha_hora, fecha_fin, modalidad, enlace_virtual, estado) " +
                    "VALUES (?, ?, CAST(? AS timestamp), CAST(? AS timestamp) + interval '1 hour', ?, ?, 'PROGRAMADA')",
                    tesisId, designacionId, body.get("fechaHora"), body.get("fechaHora"), body.get("modalidad"), body.get("enlace"));
        
        jdbc.update("UPDATE tesis.expedientes SET estado_codigo = 'SUSTENTACION_PROGRAMADA' WHERE tesis_id = ?", tesisId);
    }

    // 5. OBTENER PROGRAMACIÓN
    @GetMapping("/programacion/{tesisId}")
    public List<Map<String, Object>> obtenerProgramacion(@PathVariable Long tesisId) {
        return jdbc.queryForList("SELECT id, CAST(fecha_hora AS text) as fecha_hora, CAST(modalidad AS text) as modalidad, CAST(estado AS text) as estado FROM sustentacion.sustentaciones WHERE tesis_id = ?", tesisId);
    }

    // 6. REGISTRAR CALIFICACIÓN
    @PostMapping("/calificar/{sustentacionId}")
    @Transactional
    public void calificar(@PathVariable Long sustentacionId, @RequestBody Map<String, Object> body) {
        jdbc.update("INSERT INTO sustentacion.calificaciones (sustentacion_id, integrante_id, nota, observaciones) VALUES (?, ?, ?, ?)",
            sustentacionId, Long.valueOf(body.get("integranteId").toString()), Double.valueOf(body.get("nota").toString()), body.get("observaciones"));
    }

    // 7. OBTENER RESULTADOS Y CALCULAR PROMEDIO
    @GetMapping("/resultados/{sustentacionId}")
    public List<Map<String, Object>> obtenerResultados(@PathVariable Long sustentacionId) {
        return jdbc.queryForList("""
            SELECT CAST(u.nombres || ' ' || u.apellidos AS text) as jurado, c.nota
            FROM sustentacion.calificaciones c
            JOIN sustentacion.designacion_integrantes i ON c.integrante_id = i.id
            JOIN academico.docentes d ON i.docente_id = d.id
            JOIN seguridad.usuarios u ON d.usuario_id = u.id
            WHERE c.sustentacion_id = ?
        """, sustentacionId);
    }
}