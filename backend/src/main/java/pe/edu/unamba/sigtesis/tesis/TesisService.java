package pe.edu.unamba.sigtesis.tesis;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.unamba.sigtesis.tesis.dto.CrearTesisRequest;
import pe.edu.unamba.sigtesis.usuario.Usuario;
import pe.edu.unamba.sigtesis.usuario.UsuarioRepository;
import org.springframework.security.core.context.SecurityContextHolder;
import pe.edu.unamba.sigtesis.security.UserPrincipal;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import java.util.List;

@Service
public class TesisService {

    private final TesisRepository tesisRepo;
    private final UsuarioRepository usuarioRepo;

    @PersistenceContext
    private EntityManager em;

    public TesisService(TesisRepository tesisRepo, UsuarioRepository usuarioRepo) {
        this.tesisRepo = tesisRepo;
        this.usuarioRepo = usuarioRepo;
    }

            @Transactional
    public Tesis crearTesis(CrearTesisRequest req) {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        
        // Forzar escuela 1
        Long escuelaId = 1L;
        
        String codigoEscuela = em.createNativeQuery("SELECT codigo FROM institucion.escuelas WHERE id = :escuelaId")
                .setParameter("escuelaId", escuelaId)
                .getSingleResult().toString();

        String claveContador = "TESIS-" + escuelaId;
        Number resultadoSecuencial = (Number) em.createNativeQuery("SELECT servicio.fn_siguiente(:clave)")
                .setParameter("clave", claveContador)
                .getSingleResult();
        
        int secuencial = resultadoSecuencial.intValue();
        String codigoTesis = "T-" + codigoEscuela + "-" + java.time.Year.now().getValue() + "-" + String.format("%04d", secuencial);

        Tesis tesis = new Tesis();
        tesis.setCodigo(codigoTesis);
        tesis.setEscuelaId(escuelaId);
        tesis.setTitulo(req.titulo());
        tesis.setResumen(req.resumen());
        tesis.setCreadoPor(principal.id());

        Tesis tesisGuardada = tesisRepo.save(tesis);

        em.createNativeQuery("INSERT INTO tesis.tesistas (tesis_id, estudiante_id, es_principal, activo) " +
                             "SELECT :tesisId, e.id, true, true " +
                             "FROM academico.estudiantes e " +
                             "JOIN seguridad.usuarios u ON e.usuario_id = u.id " +
                             "WHERE u.id = :usuarioId")
          .setParameter("tesisId", tesisGuardada.getId())
          .setParameter("usuarioId", principal.id())
          .executeUpdate();

        return tesisGuardada;
    }

    public List<Tesis> listarTodas() {
        return tesisRepo.findAll();
    }
}