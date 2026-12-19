package pe.edu.unamba.sigtesis.usuario;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import pe.edu.unamba.sigtesis.security.JwtService;
import pe.edu.unamba.sigtesis.shared.ApiException;
import pe.edu.unamba.sigtesis.usuario.dto.LoginRequest;
import pe.edu.unamba.sigtesis.usuario.dto.LoginResponse;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class AuthService {

    private final UsuarioRepository repo;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    @PersistenceContext 
    private EntityManager em;
    
    @Value("${app.jwt.access-ttl-seconds}") 
    private long accessTtl;

    public AuthService(UsuarioRepository repo, PasswordEncoder encoder, JwtService jwt) {
        this.repo = repo; 
        this.encoder = encoder; 
        this.jwt = jwt;
    }

    @Transactional
    public LoginResponse login(LoginRequest req) {
        String ip = currentIp();
        Usuario u = repo.findByEmailIgnoreCase(req.email()).orElse(null);

        // Registro de intento (con CAST para PostgreSQL)
        em.createNativeQuery("SELECT seguridad.fn_registrar_intento(CAST(:email AS citext), :ok, CAST(:ip AS inet))")
          .setParameter("email", req.email())
          .setParameter("ok", false)
          .setParameter("ip", ip)
          .getSingleResult();

        if (u == null || !u.isActivo() || !encoder.matches(req.password(), u.getPasswordHash())) {
            throw new ApiException(401, "Credenciales inválidas");
        }
        if (u.getBloqueadoHasta() != null && u.getBloqueadoHasta().isAfter(OffsetDateTime.now())) {
            throw new ApiException(423, "Cuenta bloqueada hasta " + u.getBloqueadoHasta());
        }

        // Marca éxito en el log de accesos (con CAST para PostgreSQL)
        em.createNativeQuery("SELECT seguridad.fn_registrar_intento(CAST(:email AS citext), :ok, CAST(:ip AS inet))")
          .setParameter("email", req.email())
          .setParameter("ok", true)
          .setParameter("ip", ip)
          .getSingleResult();

        List<String> roles = repo.findActiveRoleCodes(u.getId());
        if (roles.isEmpty()) throw new ApiException(403, "Usuario sin roles activos");

        String token = jwt.generate(u.getId(), u.getEmail());
        return new LoginResponse(token, accessTtl, u.getId(), u.getEmail(),
                u.getNombres(), u.getApellidos(), roles, u.isDebeCambiarPassword());
    }

    private String currentIp() {
        var attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes sra) {
            HttpServletRequest r = sra.getRequest();
            String xf = r.getHeader("X-Forwarded-For");
            String ip = (xf != null && !xf.isBlank()) ? xf.split(",")[0].trim() : r.getRemoteAddr();
            // Evitar que IPs vacías o inválidas rompan el CAST a inet en Postgres
            if (ip == null || ip.isBlank() || ip.equals("0:0:0:0:0:0:0:1")) return "127.0.0.1";
            return ip;
        }
        return "127.0.0.1";
    }
}