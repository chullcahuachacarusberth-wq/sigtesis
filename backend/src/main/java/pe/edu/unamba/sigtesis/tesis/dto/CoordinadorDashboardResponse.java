package pe.edu.unamba.sigtesis.tesis.dto;

import java.util.List;

public record CoordinadorDashboardResponse(
    long tesisEnProceso,
    long tesisAprobadas,
    long totalAsesores,
    long totalSustentaciones,
    List<ExpedienteDto> ultimosExpedientes
) {
    public record ExpedienteDto(
        Long id,
        String codigo,
        String tesista,
        String estado
    ) {}
}