package pe.edu.unamba.sigtesis.tesis;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.tesis.dto.CrearTesisRequest;

import java.util.List;

@RestController
@RequestMapping("/api/v1/tesis")
public class TesisController {

    private final TesisService service;

    public TesisController(TesisService service) {
        this.service = service;
    }

    @GetMapping
    public List<Tesis> listar() {
        return service.listarTodas();
    }

    @PostMapping
    public Tesis crear(@Valid @RequestBody CrearTesisRequest req) {
        return service.crearTesis(req);
    }
}