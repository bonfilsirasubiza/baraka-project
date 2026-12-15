package rw.baraka.config;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import rw.baraka.auth.AuthUser;
import rw.baraka.auth.JwtService;
import rw.baraka.common.Db;

/** Roles and permissions are reloaded on each request so revocation is immediate. */
public class JwtFilter extends OncePerRequestFilter {
    private final JwtService jwt;
    private final Db db;

    public JwtFilter(JwtService jwt, Db db) {
        this.jwt = jwt;
        this.db = db;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                authenticate(jwt.parse(header.substring(7)));
            } catch (JwtException | IllegalArgumentException e) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(req, res);
    }

    private void authenticate(Claims c) {
        long id = Long.parseLong(c.getSubject());
        List<Map<String, Object>> users = db.list(
                "SELECT email, full_name, token_version FROM users WHERE id=? AND status='ACTIVE'", id);
        if (users.isEmpty()) return;
        Map<String, Object> u = users.get(0);
        if (!((Number) u.get("tokenVersion")).equals(((Number) c.get("tv")).intValue())) return;
        Set<String> roles = new LinkedHashSet<>();
        Set<String> perms = new LinkedHashSet<>();
        for (Map<String, Object> r : db.list("SELECT r.code, rp.permission FROM user_roles ur JOIN roles r ON r.id=ur.role_id "
                + "LEFT JOIN role_permissions rp ON rp.role_id=r.id WHERE ur.user_id=?", id)) {
            roles.add((String) r.get("code"));
            if (r.get("permission") != null) perms.add((String) r.get("permission"));
        }
        AuthUser user = new AuthUser(id, (String) u.get("email"), (String) u.get("fullName"), roles, perms);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                user, null, perms.stream().map(SimpleGrantedAuthority::new).toList()));
    }
}
