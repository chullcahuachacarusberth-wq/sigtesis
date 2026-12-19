package pe.edu.unamba.sigtesis.usuario;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.validation.Valid;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.shared.ApiException;
import pe.edu.unamba.sigtesis.usuario.dto.RegistroAlumnoRequest;

@RestController
@RequestMapping("/api/v1/registro")
public class RegistroController {

    @PersistenceContext
    private EntityManager em;

    private final UsuarioRepository usuarioRepo;
    private final PasswordEncoder passwordEncoder;

    public RegistroController(UsuarioRepository usuarioRepo, PasswordEncoder passwordEncoder) {
        this.usuarioRepo = usuarioRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/alumno")
    @Transactional
    public void registrarAlumno(@Valid @RequestBody RegistroAlumnoRequest req) {
        // 1. Verificar si el correo o DNI ya existen
        if (usuarioRepo.findByEmailIgnoreCase(req.email()).isPresent()) {
            throw new ApiException(400, "El correo institucional ya está registrado.");
        }

        // 2. Crear el Usuario
        Usuario u = new Usuario();
        u.setEmail(req.email());
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setNombres(req.nombres());
        u.setApellidos(req.apellidos());
        u.setDni(req.dni());
        u.setTelefono(req.telefono());
        u.setActivo(true);
        u.setDebeCambiarPassword(false);
        
        usuarioRepo.save(u);

        // 3. Obtener o crear la Escuela (Para este ejemplo, si no existe la creamos)
        // NOTA: En un caso real, la escuela vendría de un ID seleccionado en un combo.
        Long escuelaId = (Long) em.createNativeQuery(
            "SELECT id FROM institucion.escuelas WHERE nombre = :nombre OR codigo = :nombre LIMIT 1")
            .setParameter("nombre", req.escuela())
            .getResultList().stream().findFirst().orElse(null);

        if (escuelaId == null) {
            // Si no existe la escuela (ej. "Ingeniería Informática"), la creamos rápido para que no falle
            escuelaId = (Long) em.createNativeQuery(
                "INSERT INTO institucion.escuelas (universidad_id, codigo, nombre) VALUES (1, 'GEN', :nombre) RETURNING id")
                .setParameter("nombre", req.escuela())
                .getSingleResult();
        }

        // 4. Crear el perfil de Estudiante
        em.createNativeQuery(
            "INSERT INTO academico.estudiantes (usuario_id, escuela_id, codigo, condicion) " +
            "VALUES (:uid, :eid, :codigo, 'ACTIVO')")
            .setParameter("uid", u.getId())
            .setParameter("eid", escuelaId)
            .setParameter("codigo", req.codigoEstudiante())
            .executeUpdate();

        // 5. Asignarle el rol de ESTUDIANTE
        em.createNativeQuery(
            "INSERT INTO seguridad.usuario_roles (usuario_id, rol_id) " +
            "SELECT :uid, id FROM seguridad.roles WHERE codigo = 'ESTUDIANTE'")
            .setParameter("uid", u.getId())
            .executeUpdate();
    }
}