package pe.edu.unamba.sigtesis.usuario;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {
    Optional<Usuario> findByEmailIgnoreCase(String email);

    @Query(value = """
        SELECT r.codigo
        FROM seguridad.usuario_roles ur
        JOIN seguridad.roles r ON r.id = ur.rol_id
        WHERE ur.usuario_id = :uid
          AND ur.activo
          AND ur.vigente_desde <= now()
          AND (ur.vigente_hasta IS NULL OR ur.vigente_hasta > now())
        """, nativeQuery = true)
    List<String> findActiveRoleCodes(@Param("uid") Long uid);
}