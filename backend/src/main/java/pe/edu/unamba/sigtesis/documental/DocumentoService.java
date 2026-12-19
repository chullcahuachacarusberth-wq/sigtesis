package pe.edu.unamba.sigtesis.documental;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import pe.edu.unamba.sigtesis.shared.ApiException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.util.UUID;

@Service
public class DocumentoService {

    @PersistenceContext
    private EntityManager em;

    private final String UPLOAD_DIR = "/app/uploads/";

    @Transactional
    public void subirPlanTesis(Long tesisId, MultipartFile file) {
        try {
            if (file.isEmpty() || !file.getContentType().equals("application/pdf")) {
                throw new ApiException(400, "El archivo debe ser un PDF válido.");
            }

            // 1. Crear carpeta si no existe
            Path uploadPath = Paths.get(UPLOAD_DIR);
            if (!Files.exists(uploadPath)) Files.createDirectories(uploadPath);

            // 2. Guardar archivo físico
            String nombreOriginal = file.getOriginalFilename();
            String nombreGuardado = UUID.randomUUID().toString() + "_" + nombreOriginal;
            Path rutaDestino = uploadPath.resolve(nombreGuardado);
            Files.copy(file.getInputStream(), rutaDestino);

            // 3. Calcular hash SHA-256
            byte[] bytes = file.getBytes();
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(bytes);
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) hexString.append(String.format("%02x", b));

            // 4. Obtener el expediente_id asociado a esta tesis
            Long expedienteId = ((Number) em.createNativeQuery("SELECT id FROM tesis.expedientes WHERE tesis_id = :tesisId")
                    .setParameter("tesisId", tesisId)
                    .getSingleResult()).longValue();

            // 5. Registrar documento en la BD
            Long documentoId = ((Number) em.createNativeQuery(
                    "INSERT INTO documental.documentos (expediente_id, tipo_id, titulo, version_actual) " +
                    "VALUES (:expId, (SELECT id FROM documental.tipos_documento WHERE codigo = 'PLAN_TESIS'), 'Plan de Tesis', 0) RETURNING id")
                    .setParameter("expId", expedienteId)
                    .getSingleResult()).longValue();

            // 6. Registrar versión (el trigger de la BD maneja el número automáticamente)
            em.createNativeQuery(
                    "INSERT INTO documental.versiones_documento (documento_id, ruta_almacenamiento, nombre_original, mime_type, tamano_bytes, sha256, formal) " +
                    "VALUES (:docId, :ruta, :nombre, :mime, :tamano, :hash, true)")
                    .setParameter("docId", documentoId)
                    .setParameter("ruta", rutaDestino.toString())
                    .setParameter("nombre", nombreOriginal)
                    .setParameter("mime", file.getContentType())
                    .setParameter("tamano", file.getSize())
                    .setParameter("hash", hexString.toString())
                    .executeUpdate();

        } catch (IOException | java.security.NoSuchAlgorithmException e) {
            throw new ApiException(500, "Error al guardar el archivo: " + e.getMessage());
        }
    }
}