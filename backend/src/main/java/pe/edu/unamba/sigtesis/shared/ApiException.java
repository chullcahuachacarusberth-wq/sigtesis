package pe.edu.unamba.sigtesis.shared;

import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {
    private final HttpStatus status;
    public ApiException(int code, String msg) {
        super(msg);
        this.status = HttpStatus.valueOf(code);
    }
    public HttpStatus getStatus() { return status; }
}