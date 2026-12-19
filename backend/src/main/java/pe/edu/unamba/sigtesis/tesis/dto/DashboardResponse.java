package pe.edu.unamba.sigtesis.tesis.dto;

import java.util.List;

public record DashboardResponse(
    String nombreEstudiante,
    boolean tieneTesis,
    InfoTesis tesis,
    List<TareaDto> tareasPendientes
) {
    public record InfoTesis(
        Long id,
        Long expedienteId,
        String codigo,
        String titulo,
        String estado,
        String asesor,
        int porcentajeAvance
    ) {}

    public record TareaDto(
        Long id,
        String nombre,
        boolean completada,
        String fechaLimite
    ) {}
}