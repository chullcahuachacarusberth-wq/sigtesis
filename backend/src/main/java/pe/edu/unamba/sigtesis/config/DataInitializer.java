package pe.edu.unamba.sigtesis.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.unamba.sigtesis.usuario.Usuario;
import pe.edu.unamba.sigtesis.usuario.UsuarioRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import java.util.Optional;

@Component
@Profile("dev")  // 🔒 Solo corre en desarrollo, NUNCA en producción
public class DataInitializer implements CommandLineRunner {

    private final UsuarioRepository usuarioRepo;
    private final PasswordEncoder passwordEncoder;

    @PersistenceContext
    private EntityManager em;

    public DataInitializer(UsuarioRepository usuarioRepo, PasswordEncoder passwordEncoder) {
        this.usuarioRepo = usuarioRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        // 1. Asegurar Universidad y Escuela
        em.createNativeQuery("INSERT INTO institucion.universidades (nombre, siglas) " +
                             "VALUES ('Universidad Nacional Micaela Bastidas de Apurímac', 'UNAMBA') ON CONFLICT DO NOTHING")
          .executeUpdate();

        em.createNativeQuery("INSERT INTO institucion.escuelas (universidad_id, codigo, nombre) " +
                             "SELECT id, 'INF', 'Ingeniería Informática' FROM institucion.universidades WHERE siglas = 'UNAMBA' " +
                             "AND NOT EXISTS (SELECT 1 FROM institucion.escuelas WHERE codigo = 'INF')")
          .executeUpdate();

        // 2. Roles base (si no existen)
        em.createNativeQuery("""
            INSERT INTO seguridad.roles (codigo, nombre) VALUES 
                ('SUPERADMIN','Superadministrador'),
                ('ADMIN','Administrador institucional'),
                ('COORDINADOR','Coordinador de investigación'),
                ('DIRECTOR','Director de escuela'),
                ('SECRETARIA','Secretaría / personal administrativo'),
                ('ESTUDIANTE','Estudiante'),
                ('ASESOR','Asesor'),
                ('EVALUADOR','Evaluador'),
                ('JURADO','Jurado'),
                ('AUTORIDAD','Autoridad competente')
            ON CONFLICT (codigo) DO NOTHING
        """).executeUpdate();

        // 3. ✅ CREAR COORDINADOR SOLO SI NO EXISTE (idempotente)
        Optional<Usuario> coordinadorOpt = usuarioRepo.findByEmailIgnoreCase("coordinador@unamba.edu.pe");
        
        if (coordinadorOpt.isEmpty()) {
            // Solo crea si NO existe — NUNCA sobrescribe
            Usuario u = new Usuario();
            u.setEmail("coordinador@unamba.edu.pe");
            u.setPasswordHash(passwordEncoder.encode("Password123!"));
            u.setNombres("Manuel");
            u.setApellidos("Gomez");
            u.setActivo(true);
            u.setDebeCambiarPassword(true);  // 🔒 Fuerza cambio en primer login
            usuarioRepo.save(u);

            em.createNativeQuery("INSERT INTO seguridad.usuario_roles (usuario_id, rol_id, escuela_id) " +
                                "SELECT :uid, r.id, e.id FROM seguridad.roles r, institucion.escuelas e " +
                                "WHERE r.codigo = 'COORDINADOR' AND e.codigo = 'INF'")
            .setParameter("uid", u.getId()).executeUpdate();

            // ✅ Ya debería tener escuela_id, pero verifica:
            em.createNativeQuery("INSERT INTO academico.docentes (usuario_id, escuela_id, categoria, max_tesis_asesor) " +
                                "SELECT :uid, e.id, 'Coordinador', 0 FROM institucion.escuelas e WHERE e.codigo = 'INF'")
            .setParameter("uid", u.getId()).executeUpdate();

            em.createNativeQuery("INSERT INTO academico.docentes (usuario_id, escuela_id, categoria, max_tesis_asesor) " +
                                 "SELECT :uid, id, 'Coordinador', 0 FROM institucion.escuelas WHERE codigo = 'INF'")
              .setParameter("uid", u.getId()).executeUpdate();
              
            System.out.println("✅ COORDINADOR CREADO (email: coordinador@unamba.edu.pe / pass: Password123!)");
        } else {
            System.out.println("⏭️  Coordinador ya existe — NO se modifica contraseña (respetando cambios manuales)");
        }

        System.out.println("=========================================================");
        System.out.println("BASE DE DATOS VERIFICADA Y PREPARADA POR SPRING BOOT");
        System.out.println("=========================================================");
    }
}