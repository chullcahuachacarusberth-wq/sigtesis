package pe.edu.unamba.sigtesis.tesis;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.unamba.sigtesis.tesis.dto.CoordinadorDashboardResponse;

import java.util.List;

@Service
public class CoordinadorDashboardService {

    private final CoordinadorDashboardRepository repo;

    public CoordinadorDashboardService(CoordinadorDashboardRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public CoordinadorDashboardResponse obtenerDashboard(Long usuarioId) {
        long enProceso = repo.countTesisEnProceso(usuarioId);
        long aprobadas = repo.countTesisAprobadas(usuarioId);
        long asesores = repo.countAsesores(usuarioId);
        long sustentaciones = repo.countSustentaciones(usuarioId);

        List<CoordinadorDashboardResponse.ExpedienteDto> expedientes = repo.findUltimosExpedientes(usuarioId)
            .stream()
            .map(row -> new CoordinadorDashboardResponse.ExpedienteDto(
                ((Number) row[0]).longValue(),
                (String) row[1],
                (String) row[2],
                (String) row[3]
            ))
            .toList();

        return new CoordinadorDashboardResponse(enProceso, aprobadas, asesores, sustentaciones, expedientes);
    }
}