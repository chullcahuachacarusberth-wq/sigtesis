package pe.edu.unamba.sigtesis.usuario;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.security.UserPrincipal;
import pe.edu.unamba.sigtesis.usuario.dto.LoginRequest;
import pe.edu.unamba.sigtesis.usuario.dto.LoginResponse;
import pe.edu.unamba.sigtesis.usuario.dto.MeResponse;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService auth;
    private final UsuarioRepository repo;

    public AuthController(AuthService auth, UsuarioRepository repo) {
        this.auth = auth; this.repo = repo;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) { return auth.login(req); }

    @GetMapping("/me")
    public ResponseEntity<MeResponse> me(@AuthenticationPrincipal UserPrincipal p) {
        return repo.findById(p.id())
                .map(u -> ResponseEntity.ok(new MeResponse(u.getId(), u.getEmail(),
                        u.getNombres(), u.getApellidos(), repo.findActiveRoleCodes(u.getId()))))
                .orElse(ResponseEntity.notFound().build());
    }
}