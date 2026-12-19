package pe.edu.unamba.sigtesis.usuario.dto;

import java.util.List;

public record LoginResponse(String accessToken, long expiresInSeconds,
                            Long userId, String email, String nombres, String apellidos,
                            List<String> roles, boolean debeCambiarPassword) {}