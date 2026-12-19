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
        // 1. Buscar usuario
        Usuario u = repo.findByEmailIgnoreCase(req.email()).orElse(null);

        // 2. Validar credenciales
        if (u == null || !u.isActivo() || !encoder.matches(req.password(), u.getPasswordHash())) {
            throw new ApiException(401, "Credenciales inválidas");
        }
        
        if (u.getBloqueadoHasta() != null && u.getBloqueadoHasta().isAfter(OffsetDateTime.now())) {
            throw new ApiException(423, "Cuenta bloqueada hasta " + u.getBloqueadoHasta());
        }

        // 3. Obtener roles
        List<String> roles = repo.findActiveRoleCodes(u.getId());
        if (roles.isEmpty()) throw new ApiException(403, "Usuario sin roles activos");

        // 4. Generar Token y retornar
        String token = jwt.generate(u.getId(), u.getEmail());
        return new LoginResponse(token, accessTtl, u.getId(), u.getEmail(),
                u.getNombres(), u.getApellidos(), roles, u.isDebeCambiarPassword());
    }
}