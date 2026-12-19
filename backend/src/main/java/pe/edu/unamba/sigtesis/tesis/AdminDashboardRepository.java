package pe.edu.unamba.sigtesis.tesis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AdminDashboardRepository extends JpaRepository<Tesis, Long> {

    @Query(value = "SELECT COUNT(*) FROM seguridad.usuarios", nativeQuery = true)
    long countUsuarios();

    @Query(value = "SELECT COUNT(*) FROM tesis.tesis", nativeQuery = true)
    long countTesis();

    @Query(value = "SELECT COUNT(*) FROM tesis.expedientes WHERE estado_codigo IN ('PLAN_APROBADO', 'SUSTENTADO_APROBADO', 'CERRADO')", nativeQuery = true)
    long countTesisAprobadas();

    @Query(value = "SELECT COUNT(*) FROM tesis.expedientes WHERE estado_codigo NOT IN ('PLAN_APROBADO', 'SUSTENTADO_APROBADO', 'CERRADO', 'PLAN_DESAPROBADO', 'SUSTENTADO_DESAPROBADO')", nativeQuery = true)
    long countTesisEnProceso();

    // Tesis por Escuela (Convertimos el nombre a Texto para evitar el error de PGobject)
        // Tesis por Escuela
    @Query(value = """
        SELECT CAST(e.nombre AS text), COUNT(t.id) 
        FROM institucion.escuelas e
        LEFT JOIN tesis.tesis t ON e.id = t.escuela_id
        GROUP BY e.nombre
        """, nativeQuery = true)
    List<Object[]> countTesisPorEscuela();

    // Tesis por Estado
    @Query(value = "SELECT CAST(estado_codigo AS text), COUNT(*) FROM tesis.expedientes GROUP BY estado_codigo", nativeQuery = true)
    List<Object[]> countTesisPorEstado();

    // Últimos usuarios registrados (Ya lo habíamos arreglado, pero aseguramos el email y el rol)
        // Últimos usuarios registrados
    @Query(value = """
        SELECT u.id, 
               u.nombres || ' ' || u.apellidos as nombre, 
               CAST(u.email AS text), 
               COALESCE((SELECT CAST(r.codigo AS text) FROM seguridad.usuario_roles ur JOIN seguridad.roles r ON ur.rol_id = r.id WHERE ur.usuario_id = u.id LIMIT 1), 'SIN ROL') as rol,
               TO_CHAR(u.created_at, 'DD/MM/YYYY') as fecha
        FROM seguridad.usuarios u
        ORDER BY u.id DESC LIMIT 5
        """, nativeQuery = true)
    List<Object[]> findUltimosUsuarios();
}