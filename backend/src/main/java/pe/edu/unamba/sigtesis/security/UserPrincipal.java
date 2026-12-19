package pe.edu.unamba.sigtesis.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Principal autenticado extraído del JWT.
 * 
 * ⚠️ CRÍTICO: getAuthorities() agrega el prefijo "ROLE_" a cada rol,
 * porque Spring Security resuelve hasRole("COORDINADOR") → "ROLE_COORDINADOR".
 * Sin ese prefijo, TODOS los @PreAuthorize devuelven Access Denied.
 */
public record UserPrincipal(
    Long id,
    String email,
    String nombres,
    String apellidos,
    Set<String> roles,
    Set<String> permisos,
    Long escuelaId
) implements UserDetails {

    /**
     * Factory method de 3 argumentos — usado por JwtAuthenticationFilter.
     */
    public static UserPrincipal of(Long id, String email, List<String> roles) {
        return new UserPrincipal(
            id,
            email,
            "",
            "",
            roles != null ? Set.copyOf(roles) : Set.of(),
            Set.of(),
            null
        );
    }

    /**
     * Factory method completo — usado por AuthService al hacer login.
     */
    public static UserPrincipal of(Long id, String email, String nombres, String apellidos,
                                   List<String> roles, List<String> permisos, Long escuelaId) {
        return new UserPrincipal(
            id, email, nombres, apellidos,
            roles != null ? Set.copyOf(roles) : Set.of(),
            permisos != null ? Set.copyOf(permisos) : Set.of(),
            escuelaId
        );
    }

    // ═══════════════════════════════════════════════════════════════
    //  🔥 FIX CLAVE: prefijo ROLE_ para Spring Security
    // ═══════════════════════════════════════════════════════════════
    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return Stream.concat(
            roles.stream().map(r -> new SimpleGrantedAuthority("ROLE_" + r)),
            permisos.stream().map(SimpleGrantedAuthority::new)
        ).collect(Collectors.toSet());
    }

    @Override public String getPassword() { return null; }
    @Override public String getUsername() { return email; }
    @Override public boolean isAccountNonExpired() { return true; }
    @Override public boolean isAccountNonLocked() { return true; }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled() { return true; }
}