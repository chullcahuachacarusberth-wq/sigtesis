package pe.edu.unamba.sigtesis.tesis;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.unamba.sigtesis.security.UserPrincipal;
import pe.edu.unamba.sigtesis.tesis.dto.CoordinadorDashboardResponse;

@RestController
@RequestMapping("/api/v1/coordinador")
public class CoordinadorDashboardController {

    private final CoordinadorDashboardService service;

    public CoordinadorDashboardController(CoordinadorDashboardService service) {
        this.service = service;
    }

    @GetMapping("/dashboard")
    public CoordinadorDashboardResponse getDashboard(@AuthenticationPrincipal UserPrincipal user) {
        return service.obtenerDashboard(user.id());
    }
}