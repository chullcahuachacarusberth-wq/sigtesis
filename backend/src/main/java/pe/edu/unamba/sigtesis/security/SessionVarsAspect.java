package pe.edu.unamba.sigtesis.security;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.HttpServletRequest;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Aspect
@Component
@Order(20)   // > 10 (Transacción) => corre DENTRO del tx
public class SessionVarsAspect {

    @PersistenceContext
    private EntityManager em;

    @Before("execution(* pe.edu.unamba.sigtesis..service..*.*(..)) "
          + "|| execution(* pe.edu.unamba.sigtesis..usuario.AuthService.*(..))")
    public void setSessionVars() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        Long uid = (auth != null && auth.getPrincipal() instanceof UserPrincipal p) ? p.id() : null;
        if (uid == null) return;

        String ip = null;
        var attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes sra) {
            HttpServletRequest req = sra.getRequest();
            String xf = req.getHeader("X-Forwarded-For");
            ip = (xf != null && !xf.isBlank()) ? xf.split(",")[0].trim() : req.getRemoteAddr();
        }

        em.createNativeQuery("SELECT set_config('app.user_id', :u, true)")
                .setParameter("u", String.valueOf(uid))
                .getSingleResult();
        if (ip != null) {
            try {
                em.createNativeQuery("SELECT set_config('app.ip', :ip, true)")
                        .setParameter("ip", ip)
                        .getSingleResult();
            } catch (Exception ignored) { /* IP malformada no debe romper la request */ }
        }
    }
}