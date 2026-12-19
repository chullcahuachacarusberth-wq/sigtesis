package pe.edu.unamba.sigtesis.tesis;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.unamba.sigtesis.security.UserPrincipal;
import pe.edu.unamba.sigtesis.tesis.dto.DashboardResponse;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService service;

    public DashboardController(DashboardService service) {
        this.service = service;
    }

    @GetMapping
    public DashboardResponse getDashboard(@AuthenticationPrincipal UserPrincipal user) {
        return service.obtenerDashboard(user.email());
    }
}