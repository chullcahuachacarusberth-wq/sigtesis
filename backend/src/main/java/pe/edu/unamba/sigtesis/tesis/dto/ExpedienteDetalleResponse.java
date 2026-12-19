package pe.edu.unamba.sigtesis.tesis.dto;

import java.util.List;

public record ExpedienteDetalleResponse(
    Long id,
    String codigo,
    String titulo,
    String resumen,
    String estado,
    String tesista,
    String asesor,
    List<DocumentoDto> documentos,
    List<HistorialDto> historial
) {
    public record DocumentoDto(Long id, String nombre, String tipo, String fecha) {}
    public record HistorialDto(String estadoAnterior, String estadoNuevo, String fecha, String motivo) {}
}