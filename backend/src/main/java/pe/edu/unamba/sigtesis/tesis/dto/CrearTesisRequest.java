package pe.edu.unamba.sigtesis.tesis.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CrearTesisRequest(
    @NotNull Long escuelaId,
    @NotBlank String titulo,
    String resumen
) {}