package pe.edu.unamba.sigtesis.usuario;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.shared.ApiException;

import java.time.OffsetDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/recuperacion")
public class RecuperacionController {

    @PersistenceContext
    private EntityManager em;

    private final UsuarioRepository usuarioRepo;
    private final PasswordEncoder passwordEncoder;

    public RecuperacionController(UsuarioRepository usuarioRepo, PasswordEncoder passwordEncoder) {
        this.usuarioRepo = usuarioRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/solicitar")
    @Transactional
    public Map<String, String> solicitarCodigo(@RequestBody Map<String, String> body) {
        String identificador = body.get("identificador"); // correo o celular

        Usuario u = usuarioRepo.findByEmailIgnoreCase(identificador)
            .orElseThrow(() -> new ApiException(404, "No existe una cuenta con ese correo o celular."));

        String codigo = String.format("%06d", (int)(Math.random() * 1000000));
        OffsetDateTime expira = OffsetDateTime.now().plusMinutes(15);

        em.createNativeQuery(
            "INSERT INTO seguridad.codigos_recuperacion (usuario_id, codigo, expira_en) " +
            "VALUES (:uid, :cod, :exp)")
            .setParameter("uid", u.getId())
            .setParameter("cod", codigo)
            .setParameter("exp", expira)
            .executeUpdate();

        // En pruebas mostramos el código en la respuesta. Luego lo enviamos por correo.
        return Map.of("message", "Código enviado", "codigo", codigo);
    }

    @PostMapping("/cambiar")
    @Transactional
    public Map<String, String> cambiarPassword(@RequestBody Map<String, String> body) {
        String identificador = body.get("identificador");
        String codigo = body.get("codigo");
        String nuevaPassword = body.get("nuevaPassword");

        Usuario u = usuarioRepo.findByEmailIgnoreCase(identificador)
            .orElseThrow(() -> new ApiException(404, "Usuario no encontrado."));

        Object valido = em.createNativeQuery(
            "SELECT COUNT(*) FROM seguridad.codigos_recuperacion " +
            "WHERE usuario_id = :uid AND codigo = :cod AND usado = false AND expira_en > now()")
            .setParameter("uid", u.getId())
            .setParameter("cod", codigo)
            .getSingleResult();

        if (((Number) valido).longValue() == 0) {
            throw new ApiException(400, "Código inválido o expirado.");
        }

        u.setPasswordHash(passwordEncoder.encode(nuevaPassword));
        usuarioRepo.save(u);

        em.createNativeQuery(
            "UPDATE seguridad.codigos_recuperacion SET usado = true WHERE usuario_id = :uid AND codigo = :cod")
            .setParameter("uid", u.getId())
            .setParameter("cod", codigo)
            .executeUpdate();

        return Map.of("message", "Contraseña actualizada correctamente");
    }
}