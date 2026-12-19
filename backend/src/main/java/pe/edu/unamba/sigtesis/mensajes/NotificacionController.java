package pe.edu.unamba.sigtesis.mensajes;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pe.edu.unamba.sigtesis.security.UserPrincipal;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/notificaciones")
public class NotificacionController {

    private final JdbcTemplate jdbc;

    public NotificacionController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** GET /notificaciones/no-leidas → { total, items[] } */
    @GetMapping("/no-leidas")
    public Map<String, Object> noLeidas(@AuthenticationPrincipal UserPrincipal user) {
        Integer total = jdbc.queryForObject(
            "SELECT COUNT(*) FROM servicio.notificaciones " +
            "WHERE usuario_id = ? AND leida_en IS NULL",
            Integer.class, user.id());

        List<Map<String, Object>> items = jdbc.queryForList("""
            SELECT id, titulo, mensaje, tipo,
                   to_char(creada_en, 'DD/MM/YYYY HH24:MI') AS creada_en
            FROM servicio.notificaciones
            WHERE usuario_id = ? AND leida_en IS NULL
            ORDER BY creada_en DESC
            LIMIT 10
        """, user.id());

        return Map.of(
            "total", total != null ? total : 0,
            "items", items);
    }

    /** POST /notificaciones/{id}/leer → marca como leída */
    @PostMapping("/{id}/leer")
    public Map<String, String> marcarLeida(@PathVariable Long id,
                                           @AuthenticationPrincipal UserPrincipal user) {
        int n = jdbc.update(
            "UPDATE servicio.notificaciones SET leida_en = now() " +
            "WHERE id = ? AND usuario_id = ?", id, user.id());
        return Map.of("message", n > 0 ? "Leída" : "No encontrada");
    }

    /** POST /notificaciones/leer-todas */
    @PostMapping("/leer-todas")
    public Map<String, String> leerTodas(@AuthenticationPrincipal UserPrincipal user) {
        jdbc.update(
            "UPDATE servicio.notificaciones SET leida_en = now() " +
            "WHERE usuario_id = ? AND leida_en IS NULL", user.id());
        return Map.of("message", "Todas marcadas como leídas");
    }
}