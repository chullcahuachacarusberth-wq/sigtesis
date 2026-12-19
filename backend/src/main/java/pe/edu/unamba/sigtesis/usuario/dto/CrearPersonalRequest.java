package pe.edu.unamba.sigtesis.usuario.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CrearPersonalRequest(
    @NotBlank String nombres,
    @NotBlank String apellidos,
    @NotBlank @Size(min = 8, max = 8) String dni,
    String fotografia, // Base64 o URL
    @NotBlank String email,
    @NotBlank String telefono,
    @NotBlank String cargo,
    @NotBlank String area,
    @NotBlank String username,
    @NotBlank @Size(min = 8) String password,
    @NotBlank String rol, // "ADMIN" o "COORDINADOR"
    // Solo para coordinadores
    String codigoDocente,
    String gradoAcademico,
    String facultad,
    String escuela
) {}