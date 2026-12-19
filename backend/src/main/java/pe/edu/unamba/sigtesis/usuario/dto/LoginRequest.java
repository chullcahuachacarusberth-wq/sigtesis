package pe.edu.unamba.sigtesis.usuario.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;


public record LoginRequest(
        @Email @NotBlank String email,
        @NotBlank String password) {} 