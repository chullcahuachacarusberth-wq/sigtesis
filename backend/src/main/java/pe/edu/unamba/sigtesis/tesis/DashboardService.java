package pe.edu.unamba.sigtesis.tesis;

import org.springframework.stereotype.Service;
import pe.edu.unamba.sigtesis.tesis.dto.DashboardResponse;

import java.util.ArrayList;
import java.util.List;

@Service
public class DashboardService {

    private final DashboardRepository repo;

    public DashboardService(DashboardRepository repo) {
        this.repo = repo;
    }

    // Quitamos el @Transactional y el try-catch para evitar que oculte el error real
    public DashboardResponse obtenerDashboard(String email) {
        String nombre = repo.obtenerNombreEstudiante(email).orElse("Estudiante");
        
        List<Object[]> tesisData = repo.obtenerDatosTesis(email);
        
        // Si no hay tesis registradas para este alumno, devolvemos vacío
        if (tesisData.isEmpty()) {
            return new DashboardResponse(nombre, false, null, new ArrayList<>());
        }

        Object[] row = tesisData.get(0);
        Long idTesis = ((Number) row[0]).longValue();
        Long idExpediente = ((Number) row[1]).longValue();
        String codigo = (String) row[2];
        String titulo = (String) row[3];
        String estado = (String) row[4];
        
        String asesor = row[5] != null ? row[5].toString() : "Sin asignar";

        List<Object[]> tareasData = repo.obtenerTareas(email);
        List<DashboardResponse.TareaDto> tareas = tareasData.stream().map(t -> 
            new DashboardResponse.TareaDto(
                ((Number) t[0]).longValue(),
                (String) t[1],
                (Boolean) t[2] != null ? (Boolean) t[2] : false,
                (String) t[3]
            )
        ).toList();

        long completadas = tareas.stream().filter(DashboardResponse.TareaDto::completada).count();
        int progreso = tareas.isEmpty() ? 0 : (int) ((completadas * 100) / tareas.size());

         DashboardResponse.InfoTesis info = new DashboardResponse.InfoTesis(
            idTesis,
            idExpediente, // <--- PASARLO AQUÍ
            codigo, titulo, estado != null ? estado : "BORRADOR", asesor != null ? asesor : "Sin asignar", progreso
        );

        return new DashboardResponse(nombre, true, info, tareas);
    }
}