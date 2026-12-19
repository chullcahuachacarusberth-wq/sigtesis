package pe.edu.unamba.sigtesis.usuario.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CrearDocenteRequest(
    @NotBlank String nombres,
    @NotBlank String apellidos,
    @NotBlank @Size(min = 8, max = 8) String dni,
    @NotBlank String telefono,
    @NotBlank String username,
    @NotBlank @Size(min = 8) String password,
    @NotBlank String categoria // Ej. "Auxiliar", "Asociado", "Principal"
) {}