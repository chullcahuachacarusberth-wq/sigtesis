package pe.edu.unamba.sigtesis.tesis.dto;

import java.util.List;
import java.util.Map;

public record AdminDashboardResponse(
    long totalUsuarios,
    long totalTesis,
    long tesisAprobadas,
    long tesisEnProceso,
    Map<String, Long> tesisPorEscuela,
    Map<String, Long> tesisPorEstado,
    List<UltimoUsuario> ultimosUsuarios
) {
    public record UltimoUsuario(Long id, String nombre, String email, String rol, String fecha) {}
}