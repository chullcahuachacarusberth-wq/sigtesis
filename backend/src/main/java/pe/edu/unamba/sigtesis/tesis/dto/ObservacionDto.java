package pe.edu.unamba.sigtesis.tesis.dto;

public record ObservacionDto(
    Long id,
    String seccion,
    String descripcion,
    String estado,
    String autor,
    String fecha
) {}