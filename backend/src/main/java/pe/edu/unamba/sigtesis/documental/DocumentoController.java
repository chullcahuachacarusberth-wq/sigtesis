package pe.edu.unamba.sigtesis.documental;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/documentos")
public class DocumentoController {

    private final DocumentoService service;

    public DocumentoController(DocumentoService service) {
        this.service = service;
    }

    @PostMapping("/tesis/{tesisId}/plan")
    public ResponseEntity<String> subirPlan(@PathVariable Long tesisId, @RequestParam("file") MultipartFile file) {
        service.subirPlanTesis(tesisId, file);
        return ResponseEntity.ok("Plan de tesis subido exitosamente.");
    }
}