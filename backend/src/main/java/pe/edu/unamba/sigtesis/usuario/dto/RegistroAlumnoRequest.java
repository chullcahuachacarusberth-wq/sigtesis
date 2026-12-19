package pe.edu.unamba.sigtesis.usuario.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegistroAlumnoRequest(
    @NotBlank String nombres,
    @NotBlank String apellidos,
    @NotBlank @Size(min = 8, max = 8) String dni,
    @NotBlank String codigoEstudiante,
    @NotBlank String facultad,
    @NotBlank String escuela,
    @Email @NotBlank String email,
    @NotBlank String telefono,
    @NotBlank @Size(min = 8) String password
) {}