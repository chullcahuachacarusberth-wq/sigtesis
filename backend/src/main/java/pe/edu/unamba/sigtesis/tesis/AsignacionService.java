package pe.edu.unamba.sigtesis.tesis;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class AsignacionService {

    private final AsignacionRepository repo;

    public AsignacionService(AsignacionRepository repo) {
        this.repo = repo;
    }

    /** Docentes para el modal: si viene tesisId, usa la escuela de la tesis. */
    public List<Map<String, Object>> listarDocentesParaAsignacion(Long usuarioId, Long tesisId) {
        Long escuelaId = tesisId != null
            ? repo.obtenerEscuelaDeTesis(tesisId)
            : repo.obtenerEscuelaDelUsuario(usuarioId);
        if (escuelaId == null) {
            throw new IllegalStateException(
                "No se pudo determinar la escuela. Verifique que el coordinador tenga escuela " +
                "asignada en academico.docentes o que la tesis exista.");
        }
        return repo.listarDocentesPorEscuela(escuelaId);
    }

    public List<Map<String, Object>> listarTesisSinAsesor(Long usuarioId) {
        Long escuelaId = repo.obtenerEscuelaDelUsuario(usuarioId);
        if (escuelaId == null) {
            throw new IllegalStateException("El coordinador no tiene escuela asignada");
        }
        return repo.listarTesisSinAsesor(escuelaId);
    }

    @Transactional
    public ResultadoAsignacion asignarAsesor(Long tesisId, Long docenteId, String motivo, Long coordinadorId) {
        Long escuelaTesis = repo.obtenerEscuelaDeTesis(tesisId);
        if (escuelaTesis == null) {
            throw new IllegalArgumentException("La tesis no existe o fue eliminada");
        }
        Long escuelaCoord = repo.obtenerEscuelaDelUsuario(coordinadorId);
        if (escuelaCoord != null && !escuelaCoord.equals(escuelaTesis)) {
            throw new SecurityException("La tesis no pertenece a su escuela");
        }

        Map<String, Object> docente = repo.buscarDocenteConCupo(docenteId, escuelaTesis);
        if (docente == null) {
            throw new IllegalArgumentException("Docente no encontrado en la escuela de la tesis");
        }
        int max = ((Number) docente.get("max_tesis_asesor")).intValue();
        int actuales = ((Number) docente.get("actuales")).intValue();
        if (actuales >= max) {
            throw new IllegalStateException(
                String.format("El docente alcanzó su carga máxima de asesoría (%d/%d)", actuales, max));
        }

        int reemplazadas = repo.marcarAsignacionesVigentesComoReemplazadas(tesisId,
            motivo != null ? "Reasignación: " + motivo : "Reasignación por coordinador");
        repo.insertarDesignacion(tesisId, docenteId, coordinadorId);
        repo.registrarActuacion(tesisId, coordinadorId,
            (reemplazadas > 0 ? "Reasignó" : "Asignó") + " asesor (docente_id=" + docenteId + ")");
        repo.notificarAsesor(docenteId, tesisId, coordinadorId);

        return new ResultadoAsignacion(tesisId, docenteId, "DESIGNADO", reemplazadas);
    }

    public record ResultadoAsignacion(Long tesisId, Long docenteId, String estado, int reemplazadas) {}
}