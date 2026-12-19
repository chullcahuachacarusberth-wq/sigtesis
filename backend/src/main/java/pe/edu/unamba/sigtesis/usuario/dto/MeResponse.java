package pe.edu.unamba.sigtesis.usuario.dto;

import java.util.List;

public record MeResponse(Long id, String email, String nombres, String apellidos, List<String> roles) {}