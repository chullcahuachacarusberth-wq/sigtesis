package pe.edu.unamba.sigtesis.tesis;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.security.UserPrincipal;
import pe.edu.unamba.sigtesis.shared.ApiException;
import pe.edu.unamba.sigtesis.tesis.dto.ExpedienteDetalleResponse;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/expedientes")
public class ExpedienteController {

    private final JdbcTemplate jdbc;

    public ExpedienteController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/{id}")
    public ExpedienteDetalleResponse obtenerDetalle(@PathVariable Long id) {
        // 1. Datos generales
        String sqlGeneral = """
            SELECT e.id, e.codigo, t.titulo, t.resumen, CAST(e.estado_codigo AS text),
                   u.nombres || ' ' || u.apellidos as tesista,
                   COALESCE((SELECT us.nombres || ' ' || us.apellidos FROM tesis.asignaciones_asesor a 
                    JOIN academico.docentes d ON a.docente_id = d.id 
                    JOIN seguridad.usuarios us ON d.usuario_id = us.id 
                    WHERE a.tesis_id = t.id AND a.estado IN ('DESIGNADO', 'ACEPTADO') LIMIT 1), 'Sin asignar') as asesor
            FROM tesis.expedientes e
            JOIN tesis.tesis t ON e.tesis_id = t.id
            JOIN tesis.tesistas ts ON t.id = ts.tesis_id
            JOIN academico.estudiantes est ON ts.estudiante_id = est.id
            JOIN seguridad.usuarios u ON est.usuario_id = u.id
            WHERE e.id = ?
        """;
        
        List<Map<String, Object>> rows = jdbc.queryForList(sqlGeneral, id);
        if (rows.isEmpty()) throw new ApiException(404, "Expediente no encontrado");
        
        Map<String, Object> row = rows.get(0);

        // 2. Documentos
        String sqlDocs = """
            SELECT d.id, d.titulo as nombre, td.nombre as tipo, TO_CHAR(v.subido_en, 'DD/MM/YYYY') as fecha
            FROM documental.documentos d
            JOIN documental.tipos_documento td ON d.tipo_id = td.id
            JOIN documental.versiones_documento v ON d.id = v.documento_id
            WHERE d.expediente_id = ?
            ORDER BY v.subido_en DESC
        """;
        List<ExpedienteDetalleResponse.DocumentoDto> docs = jdbc.query(sqlDocs, (rs, rowNum) -> 
            new ExpedienteDetalleResponse.DocumentoDto(
                rs.getLong("id"), rs.getString("nombre"), rs.getString("tipo"), rs.getString("fecha")
            ), id);

        // 3. Historial
        String sqlHist = """
            SELECT CAST(estado_anterior AS text), CAST(estado_nuevo AS text), TO_CHAR(fecha, 'DD/MM/YYYY HH24:MI') as fecha, motivo
            FROM tesis.historial_estados
            WHERE expediente_id = ?
            ORDER BY fecha ASC
        """;
        List<ExpedienteDetalleResponse.HistorialDto> hist = jdbc.query(sqlHist, (rs, rowNum) -> 
            new ExpedienteDetalleResponse.HistorialDto(
                rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4)
            ), id);

        return new ExpedienteDetalleResponse(
            (Long) row.get("id"),
            (String) row.get("codigo"),
            (String) row.get("titulo"),
            (String) row.get("resumen"),
            (String) row.get("estado_codigo"),
            (String) row.get("tesista"),
            (String) row.get("asesor"),
            docs,
            hist
        );
    }

    @PostMapping("/{id}/estado")
    @Transactional
    public void cambiarEstado(@PathVariable Long id, @RequestBody Map<String, String> body, @AuthenticationPrincipal UserPrincipal user) {
        String nuevoEstado = body.get("estado");
        String motivo = body.get("motivo");

        if (nuevoEstado == null || nuevoEstado.isEmpty()) {
            throw new ApiException(400, "El nuevo estado es requerido");
        }

        try {
            // Llamamos a la función de la base de datos que creamos al inicio
            jdbc.queryForObject("SELECT tesis.fn_cambiar_estado(?, ?, ?)", Void.class, id, nuevoEstado, motivo);
        } catch (Exception e) {
            throw new ApiException(400, "Error al cambiar estado: " + e.getMessage());
        }
    }
}