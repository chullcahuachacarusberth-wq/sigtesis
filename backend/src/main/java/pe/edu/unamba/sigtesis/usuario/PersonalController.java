package pe.edu.unamba.sigtesis.usuario;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.validation.Valid;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.shared.ApiException;
import pe.edu.unamba.sigtesis.usuario.dto.CrearPersonalRequest;

@RestController
@RequestMapping("/api/v1/personal")
public class PersonalController {

    @PersistenceContext
    private EntityManager em;

    private final UsuarioRepository usuarioRepo;
    private final PasswordEncoder passwordEncoder;

    public PersonalController(UsuarioRepository usuarioRepo, PasswordEncoder passwordEncoder) {
        this.usuarioRepo = usuarioRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping
    @Transactional
    public void crearPersonal(@Valid @RequestBody CrearPersonalRequest req) {
        
        // 1. Limpiar el username (quitar espacios y pasar a minúsculas)
        String usernameLimpio = req.username().trim().toLowerCase();
        
        // Si por error el usuario puso "@unamba.edu.pe", lo quitamos para no duplicar
        if (usernameLimpio.contains("@unamba.edu.pe")) {
            usernameLimpio = usernameLimpio.replace("@unamba.edu.pe", "");
        }

        // 2. Construir el correo institucional obligatorio
        String correoFinal = usernameLimpio + "@unamba.edu.pe";

        // 3. Verificar si el correo ya existe
        if (usuarioRepo.findByEmailIgnoreCase(correoFinal).isPresent()) {
            throw new ApiException(400, "El nombre de usuario ya está en uso. Intenta con otro.");
        }

        // 4. Crear el Usuario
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

        // 5. Asignar el Rol (ADMIN o COORDINADOR)
        em.createNativeQuery("INSERT INTO seguridad.usuario_roles (usuario_id, rol_id) " +
                             "SELECT :uid, id FROM seguridad.roles WHERE codigo = :rol")
          .setParameter("uid", u.getId())
          .setParameter("rol", req.rol())
          .executeUpdate();

        // 6. Si es COORDINADOR (que también es Docente), crear su perfil en academico.docentes
        if ("COORDINADOR".equals(req.rol())) {
            Long escuelaId = 1L; 
            
            // Intentamos buscar la escuela por el nombre que escribió en el formulario
            if (req.escuela() != null && !req.escuela().isEmpty()) {
                Object res = em.createNativeQuery("SELECT id FROM institucion.escuelas WHERE LOWER(nombre) LIKE LOWER(:nombre) LIMIT 1")
                    .setParameter("nombre", req.escuela())
                    .getResultList().stream().findFirst().orElse(null);
                    
                if (res != null) {
                    escuelaId = ((Number) res).longValue();
                }
            }

            em.createNativeQuery("INSERT INTO academico.docentes (usuario_id, escuela_id, categoria) " +
                                 "VALUES (:uid, :eid, 'Coordinador')")
              .setParameter("uid", u.getId())
              .setParameter("eid", escuelaId)
              .executeUpdate();
        }
    }
}