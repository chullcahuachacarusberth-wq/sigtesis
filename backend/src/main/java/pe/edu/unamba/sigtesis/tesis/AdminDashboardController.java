package pe.edu.unamba.sigtesis.tesis;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.unamba.sigtesis.tesis.dto.AdminDashboardResponse;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminDashboardController {

    private final AdminDashboardRepository repo;

    public AdminDashboardController(AdminDashboardRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/dashboard")
    public AdminDashboardResponse getDashboard() {
        Map<String, Long> porEscuela = new LinkedHashMap<>();
        for (Object[] row : repo.countTesisPorEscuela()) {
            porEscuela.put((String) row[0], ((Number) row[1]).longValue());
        }

        Map<String, Long> porEstado = new LinkedHashMap<>();
        for (Object[] row : repo.countTesisPorEstado()) {
            porEstado.put(((String) row[0]).replace("_", " "), ((Number) row[1]).longValue());
        }

        List<AdminDashboardResponse.UltimoUsuario> usuarios = repo.findUltimosUsuarios().stream()
            .map(r -> new AdminDashboardResponse.UltimoUsuario(
                ((Number) r[0]).longValue(), (String) r[1], (String) r[2], (String) r[3], (String) r[4]
            )).toList();

        return new AdminDashboardResponse(
            repo.countUsuarios(),
            repo.countTesis(),
            repo.countTesisAprobadas(),
            repo.countTesisEnProceso(),
            porEscuela,
            porEstado,
            usuarios
        );
    }
}