package pe.edu.unamba.sigtesis.shared;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.OffsetDateTime;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> api(ApiException e) {
        return ResponseEntity.status(e.getStatus()).body(body(e.getStatus().value(), e.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> validation(MethodArgumentNotValidException e) {
        String msg = e.getBindingResult().getFieldErrors().stream()
                .findFirst().map(f -> f.getField() + ": " + f.getDefaultMessage()).orElse("Validación");
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body(400, msg));
    }

        @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> any(Exception e) {
        e.printStackTrace(); // Esto imprimirá el error real en los logs de Docker
        String mensaje = e.getMessage() != null ? e.getMessage() : "Error interno";
        return ResponseEntity.status(500).body(body(500, mensaje));
    }

    private Map<String, Object> body(int code, String msg) {
        return Map.of("status", code, "message", msg, "timestamp", OffsetDateTime.now().toString());
    }
}