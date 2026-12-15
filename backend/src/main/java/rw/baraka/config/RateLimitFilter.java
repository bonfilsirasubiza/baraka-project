package rw.baraka.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Fixed one-minute window, per IP. Single-instance only; use a shared store when scaling out. */
@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private record Window(long minute, int count) {
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String path = req.getRequestURI();
        int limit = path.startsWith("/api/v1/auth/") ? 20
                : path.startsWith("/api/v1/payments") || path.startsWith("/api/v1/public/") ? 60 : 0;
        if (limit > 0) {
            long minute = System.currentTimeMillis() / 60000;
            if (windows.size() > 10000) windows.values().removeIf(w -> w.minute() < minute);
            Window w = windows.merge(req.getRemoteAddr() + "|" + path, new Window(minute, 1),
                    (old, fresh) -> old.minute() == minute ? new Window(minute, old.count() + 1) : fresh);
            if (w.count() > limit) {
                res.setStatus(429);
                res.setContentType("application/json");
                res.getWriter().write("{\"success\":false,\"message\":\"Too many requests, try again shortly\"}");
                return;
            }
        }
        chain.doFilter(req, res);
    }
}
