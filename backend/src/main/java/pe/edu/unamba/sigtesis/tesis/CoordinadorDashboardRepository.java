package pe.edu.unamba.sigtesis.tesis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CoordinadorDashboardRepository extends JpaRepository<Tesis, Long> {

    @Query(value = """
        SELECT COUNT(*) FROM tesis.expedientes e
        JOIN tesis.tesis t ON e.tesis_id = t.id
        WHERE t.escuela_id = (SELECT escuela_id FROM academico.docentes WHERE usuario_id = :usuarioId)
        AND e.estado_codigo NOT IN ('PLAN_APROBADO', 'SUSTENTADO_APROBADO', 'CERRADO', 'PLAN_DESAPROBADO', 'SUSTENTADO_DESAPROBADO')
        """, nativeQuery = true)
    long countTesisEnProceso(@Param("usuarioId") Long usuarioId);

    @Query(value = """
        SELECT COUNT(*) FROM tesis.expedientes e
        JOIN tesis.tesis t ON e.tesis_id = t.id
        WHERE t.escuela_id = (SELECT escuela_id FROM academico.docentes WHERE usuario_id = :usuarioId)
        AND e.estado_codigo IN ('PLAN_APROBADO', 'SUSTENTADO_APROBADO', 'CERRADO')
        """, nativeQuery = true)
    long countTesisAprobadas(@Param("usuarioId") Long usuarioId);

    @Query(value = """
        SELECT COUNT(*) FROM academico.docentes d
        WHERE d.escuela_id = (SELECT escuela_id FROM academico.docentes WHERE usuario_id = :usuarioId)
        """, nativeQuery = true)
    long countAsesores(@Param("usuarioId") Long usuarioId);

    @Query(value = """
        SELECT COUNT(*) FROM sustentacion.sustentaciones s
        JOIN tesis.tesis t ON s.tesis_id = t.id
        WHERE t.escuela_id = (SELECT escuela_id FROM academico.docentes WHERE usuario_id = :usuarioId)
        """, nativeQuery = true)
    long countSustentaciones(@Param("usuarioId") Long usuarioId);

    @Query(value = """
        SELECT 
            e.id, 
            CAST(t.codigo AS text) as codigo, 
            CAST(u.nombres || ' ' || u.apellidos AS text) as tesista, 
            CAST(e.estado_codigo AS text) as estado
        FROM tesis.expedientes e
        JOIN tesis.tesis t ON e.tesis_id = t.id
        JOIN tesis.tesistas ts ON t.id = ts.tesis_id
        JOIN academico.estudiantes est ON ts.estudiante_id = est.id
        JOIN seguridad.usuarios u ON est.usuario_id = u.id
        WHERE t.escuela_id = (SELECT escuela_id FROM academico.docentes WHERE usuario_id = :usuarioId)
        ORDER BY e.abierto_en DESC
        LIMIT 5
        """, nativeQuery = true)
    List<Object[]> findUltimosExpedientes(@Param("usuarioId") Long usuarioId);
}