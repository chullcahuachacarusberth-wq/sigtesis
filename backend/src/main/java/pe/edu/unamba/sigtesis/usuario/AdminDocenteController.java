package pe.edu.unamba.sigtesis.usuario;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.validation.Valid;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.shared.ApiException;
import pe.edu.unamba.sigtesis.usuario.dto.CrearDocenteRequest;

@RestController
@RequestMapping("/api/v1/admin/docentes")
public class AdminDocenteController {

    @PersistenceContext
    private EntityManager em;

    private final UsuarioRepository usuarioRepo;
    private final PasswordEncoder passwordEncoder;

    public AdminDocenteController(UsuarioRepository usuarioRepo, PasswordEncoder passwordEncoder) {
        this.usuarioRepo = usuarioRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping
    @Transactional
    public void crearDocente(@Valid @RequestBody CrearDocenteRequest req) {
        // 1. Limpiar el username
        String usernameLimpio = req.username().trim().toLowerCase();
        if (usernameLimpio.contains("@unamba.edu.pe")) {
            usernameLimpio = usernameLimpio.replace("@unamba.edu.pe", "");
        }
        String correoFinal = usernameLimpio + "@unamba.edu.pe";

        // 2. Verificar si ya existe
        if (usuarioRepo.findByEmailIgnoreCase(correoFinal).isPresent()) {
            throw new ApiException(400, "El nombre de usuario ya está en uso.");
        }

        // 3. Crear el Usuario
        Usuario u = new Usuario();
        u.setEmail(correoFinal);
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setNombres(req.nombres());
        u.setApellidos(req.apellidos());
        u.setDni(req.dni());
        u.setTelefono(req.telefono());
        u.setActivo(true);
        u.setDebeCambiarPassword(false);
        usuarioRepo.save(u);

        // 4. Asignar el rol de ASESOR
        em.createNativeQuery("INSERT INTO seguridad.usuario_roles (usuario_id, rol_id) " +
                             "SELECT :uid, id FROM seguridad.roles WHERE codigo = 'ASESOR'")
          .setParameter("uid", u.getId())
          .executeUpdate();

        // 5. Crear el perfil de Docente (escuela 1 por defecto)
        em.createNativeQuery("INSERT INTO academico.docentes (usuario_id, escuela_id, categoria) " +
                             "VALUES (:uid, 1, :categoria)")
          .setParameter("uid", u.getId())
          .setParameter("categoria", req.categoria())
          .executeUpdate();
    }
}