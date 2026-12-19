package pe.edu.unamba.sigtesis.tesis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DashboardRepository extends JpaRepository<Tesis, Long> {

    @Query(value = "SELECT u.nombres || ' ' || u.apellidos FROM seguridad.usuarios u WHERE u.email = :email LIMIT 1", nativeQuery = true)
    Optional<String> obtenerNombreEstudiante(@Param("email") String email);

    @Query(value = """
        SELECT 
            t.id, 
            e.id,
            CAST(t.codigo AS text) as codigoTesis,
            CAST(t.titulo AS text) as tituloTesis,
            CAST(e.estado_codigo AS text) as estadoExpediente,
            COALESCE(
                (SELECT us.nombres || ' ' || us.apellidos 
                 FROM tesis.asignaciones_asesor a 
                 JOIN academico.docentes d ON a.docente_id = d.id 
                 JOIN seguridad.usuarios us ON d.usuario_id = us.id 
                 WHERE a.tesis_id = t.id AND a.estado IN ('DESIGNADO', 'ACEPTADO') 
                 LIMIT 1),
                'Sin asignar'
            ) as nombreAsesor
        FROM academico.estudiantes est
        JOIN seguridad.usuarios u ON est.usuario_id = u.id
        JOIN tesis.tesistas ts ON ts.estudiante_id = est.id AND ts.activo = true
        JOIN tesis.tesis t ON ts.tesis_id = t.id
        JOIN tesis.expedientes e ON e.tesis_id = t.id
        WHERE u.email = :email LIMIT 1
        """, nativeQuery = true)
    List<Object[]> obtenerDatosTesis(@Param("email") String email);

    @Query(value = """
        SELECT act.id, act.nombre, act.completada, CAST(act.fecha_fin AS text)
        FROM tesis.actividades act
        JOIN tesis.cronogramas c ON act.cronograma_id = c.id AND c.vigente = true
        JOIN tesis.tesis t ON c.tesis_id = t.id
        JOIN tesis.tesistas ts ON ts.tesis_id = t.id
        JOIN academico.estudiantes est ON ts.estudiante_id = est.id
        JOIN seguridad.usuarios u ON est.usuario_id = u.id
        WHERE u.email = :email
        ORDER BY act.fecha_fin ASC
        """, nativeQuery = true)
    List<Object[]> obtenerTareas(@Param("email") String email);
}