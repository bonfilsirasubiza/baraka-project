package rw.baraka.admin;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.common.Db;
import rw.baraka.common.RecentErrors;

/** SuperAdmin platform health check. Runs live checks and shows recent error log entries. */
@RestController
@RequestMapping("/api/v1/admin/health-check")
public class HealthController {
    private final Db db;
    private final RecentErrors errors;
    private final int serverPort;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2))
            .followRedirects(HttpClient.Redirect.NORMAL).build();

    public HealthController(Db db, RecentErrors errors, @Value("${server.port:8080}") int serverPort) {
        this.db = db;
        this.errors = errors;
        this.serverPort = serverPort;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    public Map<String, Object> check() {
        List<Map<String, Object>> checks = new ArrayList<>();
        String now = Instant.now().toString();
        checks.add(result("api", "Backend API", "WORKING", "API answered this request", now));
        checks.add(databaseCheck(now));
        checks.add(authCheck(now));
        checks.add(searchCheck(now));
        checks.add(functionCheck("orders", "Orders", "SELECT count(*) FROM orders", "SELECT count(*) FROM pg_proc WHERE proname IN ('place_order','confirm_order','cancel_order')", 3, now));
        checks.add(functionCheck("serviceRequests", "Service requests", "SELECT count(*) FROM service_requests", "SELECT count(*) FROM pg_proc WHERE proname='notify_user'", 1, now));
        checks.add(stockCheck(now));
        checks.add(tableCheck("notifications", "Notifications", "SELECT count(*) FROM notifications", now));
        checks.add(imageCheck(now));

        String overall = "WORKING";
        for (Map<String, Object> c : checks) {
            if ("DOWN".equals(c.get("status"))) { overall = "DOWN"; break; }
            if ("WARNING".equals(c.get("status"))) overall = "WARNING";
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("checkedAt", now);
        out.put("overall", overall);
        out.put("checks", checks);
        out.put("errors", errors.recent(25));
        return out;
    }

    private Map<String, Object> databaseCheck(String at) {
        try {
            Long one = db.value(Long.class, "SELECT 1");
            Long products = db.value(Long.class, "SELECT count(*) FROM products");
            if (one == null || one != 1) return result("database", "Database", "DOWN", "Database did not answer", at);
            return result("database", "Database", "WORKING", "Connected. " + products + " products stored", at);
        } catch (Exception e) {
            return result("database", "Database", "DOWN", "Database is not reachable", at);
        }
    }

    private Map<String, Object> authCheck(String at) {
        try {
            Long active = db.value(Long.class, "SELECT count(*) FROM users WHERE status='ACTIVE'");
            return result("authentication", "Authentication", "WORKING", active + " active accounts can sign in", at);
        } catch (Exception e) {
            return result("authentication", "Authentication", "DOWN", "Could not read the accounts table", at);
        }
    }

    private Map<String, Object> searchCheck(String at) {
        try {
            Long trgm = db.value(Long.class, "SELECT count(*) FROM pg_extension WHERE extname='pg_trgm'");
            Long n = db.value(Long.class, "SELECT count(*) FROM products WHERE name ILIKE '%a%'");
            if (trgm == null || trgm == 0) {
                return result("productSearch", "Product search", "WARNING", "pg_trgm is not installed. Simple text search is used (" + n + " products matched)", at);
            }
            return result("productSearch", "Product search", "WORKING", "Search index ready. " + n + " products matched a test search", at);
        } catch (Exception e) {
            try {
                Long n = db.value(Long.class, "SELECT count(*) FROM products WHERE strpos(lower(name), 'a') > 0");
                return result("productSearch", "Product search", "WARNING", "pg_trgm failed. Simple text search works (" + n + " matched)", at);
            } catch (Exception again) {
                return result("productSearch", "Product search", "DOWN", "Product search failed", at);
            }
        }
    }

    private Map<String, Object> functionCheck(String key, String label, String countSql, String fnSql, int expected, String at) {
        try {
            Long rows = db.value(Long.class, countSql);
            Long fns = db.value(Long.class, fnSql);
            if (fns == null || fns < expected) {
                return result(key, label, "DOWN", "Required database business rules are missing", at);
            }
            return result(key, label, "WORKING", rows + " records, business rules loaded", at);
        } catch (Exception e) {
            return result(key, label, "DOWN", label + " check failed", at);
        }
    }

    private Map<String, Object> stockCheck(String at) {
        try {
            Map<String, Object> row = db.one("SELECT coalesce(sum(on_hand),0) AS units, coalesce(sum(on_hand*avg_cost),0) AS value, "
                    + "count(*) FILTER (WHERE on_hand-reserved<=0) AS out, count(*) FILTER (WHERE on_hand-reserved>0 AND on_hand<=p.min_stock) AS low "
                    + "FROM inventory_balances b JOIN products p ON p.id=b.product_id");
            String status = ((Number) row.get("units")).longValue() == 0 ? "WARNING" : "WORKING";
            return result("stock", "Stock", status, row.get("units") + " units in stock, value RWF " + row.get("value")
                    + ", " + row.get("low") + " low, " + row.get("out") + " out of stock", at);
        } catch (Exception e) {
            return result("stock", "Stock", "DOWN", "Stock tables could not be read", at);
        }
    }

    private Map<String, Object> tableCheck(String key, String label, String sql, String at) {
        try {
            Long n = db.value(Long.class, sql);
            return result(key, label, "WORKING", n + " records", at);
        } catch (Exception e) {
            return result(key, label, "DOWN", label + " table could not be read", at);
        }
    }

    private Map<String, Object> imageCheck(String at) {
        try {
            List<String> urls = db.list("SELECT DISTINCT image_url FROM products WHERE image_url IS NOT NULL AND trim(image_url)<>'' LIMIT 5")
                    .stream().map(m -> (String) m.get("imageUrl")).toList();
            if (urls.isEmpty()) {
                return result("imageLinks", "Image links", "WARNING", "No product image URLs to check", at);
            }
            List<String> sample = urls.subList(0, Math.min(3, urls.size()));
            List<CompletableFuture<Boolean>> futures = new ArrayList<>();
            for (String raw : sample) {
                String url = raw.startsWith("/") ? "http://127.0.0.1:" + serverPort + raw : raw;
                futures.add(HttpClient.newHttpClient().sendAsync(HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(3))
                        .header("User-Agent", "BarakaHealthCheck/1.0").GET().build(), HttpResponse.BodyHandlers.discarding())
                        .thenApply(r -> r.statusCode() >= 200 && r.statusCode() < 400)
                        .exceptionally(e -> false));
            }
            int ok = 0;
            for (CompletableFuture<Boolean> f : futures) if (Boolean.TRUE.equals(f.join())) ok++;
            if (ok == sample.size()) {
                return result("imageLinks", "Image links", "WORKING", ok + " of " + sample.size() + " sampled image links reachable", at);
            }
            return result("imageLinks", "Image links", ok == 0 ? "DOWN" : "WARNING", ok + " of " + sample.size() + " sampled image links reachable", at);
        } catch (Exception e) {
            return result("imageLinks", "Image links", "WARNING", "Image link check could not run", at);
        }
    }

    private static Map<String, Object> result(String key, String label, String status, String detail, String at) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("key", key);
        m.put("label", label);
        m.put("status", status);
        m.put("detail", detail);
        m.put("lastCheckedAt", at);
        return m;
    }
}
