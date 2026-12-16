package rw.baraka.admin;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.auth.AuthUser;
import rw.baraka.common.ApiException;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Audit;
import rw.baraka.common.Db;

/** One permission-checked, audited CRUD implementation for all simple modules. */
@RestController
@RequestMapping("/api/v1/admin/resources/{name}")
public class ResourceController {
    private final Db db;
    private final Audit audit;

    public ResourceController(Db db, Audit audit) {
        this.db = db;
        this.audit = audit;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> list(@PathVariable String name, @AuthenticationPrincipal AuthUser user,
            @RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size, @RequestParam(defaultValue = "id") String sort,
            @RequestParam(defaultValue = "desc") String dir) {
        Resource r = resource(name);
        require(user, r.read());
        String order = (sort.equals("id") || r.columns().contains(sort) ? sort : "id") + (dir.equals("asc") ? " ASC" : " DESC");
        List<Object> args = new ArrayList<>();
        String from = "FROM " + r.table();
        if (!q.isBlank()) {
            from += " WHERE " + r.search().stream().map(c -> c + " ILIKE ?").collect(Collectors.joining(" OR "));
            r.search().forEach(c -> args.add("%" + q.trim() + "%"));
        }
        String select = r.table().equals("products")
                ? "SELECT id," + String.join(",", r.columns()) : "SELECT *";
        return ApiResponse.ok(db.page(select, from, order, page, size, args));
    }

    @PostMapping
    @Transactional
    public ApiResponse<Map<String, Object>> create(@PathVariable String name, @AuthenticationPrincipal AuthUser user,
                                                   @RequestBody Map<String, Object> body) {
        Resource r = resource(name);
        require(user, r.create());
        validate(r, body, true);
        List<String> cols = new ArrayList<>();
        List<Object> args = new ArrayList<>();
        collect(r, body, cols, args, false);
        if (cols.isEmpty()) throw ApiException.bad("Nothing to save");
        if (r.table().equals("expenses")) {
            cols.add("created_by");
            args.add(user.id());
        }
        Long id = db.value(Long.class, "INSERT INTO " + r.table() + "(" + String.join(",", cols) + ") VALUES("
                + cols.stream().map(c -> "?").collect(Collectors.joining(",")) + ") RETURNING id", args.toArray());
        Map<String, Object> saved = row(r, id);
        audit.log(user.id(), "CREATE", r.table(), id, null, saved);
        return ApiResponse.ok(saved);
    }

    @PutMapping("/{id}")
    @Transactional
    public ApiResponse<Map<String, Object>> update(@PathVariable String name, @PathVariable long id,
            @AuthenticationPrincipal AuthUser user, @RequestBody Map<String, Object> body) {
        Resource r = resource(name);
        require(user, r.update());
        validate(r, body, false);
        Map<String, Object> before = row(r, id);
        if (r.table().equals("expenses") && !"PENDING".equals(before.get("status"))) {
            throw ApiException.bad("Only pending expenses can be edited");
        }
        if (r.table().equals("purchase_orders") && ((Number) before.get("receivedQty")).intValue() > 0
                && (body.containsKey("productId") || body.containsKey("warehouseId") || body.containsKey("unitCost"))) {
            throw ApiException.bad("Goods were already received against this purchase order");
        }
        List<String> cols = new ArrayList<>();
        List<Object> args = new ArrayList<>();
        collect(r, body, cols, args, true);
        if (cols.isEmpty()) throw ApiException.bad("Nothing to save");
        args.add(id);
        db.update("UPDATE " + r.table() + " SET " + cols.stream().map(c -> c + "=?").collect(Collectors.joining(","))
                + (r.table().equals("products") ? ",updated_at=now()" : "") + " WHERE id=?", args.toArray());
        Map<String, Object> after = row(r, id);
        audit.log(user.id(), "UPDATE", r.table(), id, before, after);
        return ApiResponse.ok(after);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ApiResponse<Void> deactivate(@PathVariable String name, @PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        Resource r = resource(name);
        require(user, r.table().equals("products") ? "PRODUCT_DELETE" : r.update());
        if (r.softDelete() == null) throw ApiException.bad("These records are permanent business history");
        Map<String, Object> before = row(r, id);
        String[] s = r.softDelete().split("=");
        db.update("UPDATE " + r.table() + " SET " + s[0] + "=? WHERE id=?", s[1], id);
        audit.log(user.id(), "DEACTIVATE", r.table(), id, before, row(r, id));
        return ApiResponse.done("Deactivated");
    }

    /** Backend validation for the managed modules. Keeps bad input out before it reaches SQL constraints. */
    private static void validate(Resource r, Map<String, Object> body, boolean create) {
        if (body == null) throw ApiException.bad("Nothing to save");
        switch (r.table()) {
            case "products" -> {
                required(body, create, "name", "Product name");
                required(body, create, "sku", "SKU");
                required(body, create, "categoryId", "Category");
                required(body, create, "price", "Price");
                nonNegative(body, "price", "Price");
                nonNegative(body, "discountPrice", "Discount price");
                nonNegative(body, "purchaseCost", "Purchase cost");
                nonNegative(body, "minStock", "Low-stock alert level");
                nonNegative(body, "warrantyMonths", "Warranty months");
                if (num(body.get("price")) != null && num(body.get("discountPrice")) != null && num(body.get("discountPrice")) >= num(body.get("price"))) {
                    throw ApiException.bad("Discount price must be lower than the price");
                }
                if (body.get("condition") != null && !List.of("NEW", "USED", "REFURBISHED").contains(String.valueOf(body.get("condition")))) {
                    throw ApiException.bad("Condition must be NEW, USED or REFURBISHED");
                }
                url(body, "imageUrl", "Online image URL");
            }
            case "categories" -> {
                required(body, create, "name", "Category name");
                required(body, create, "slug", "Slug");
                String slug = text(body.get("slug"));
                if (slug != null && !slug.matches("[a-z0-9][a-z0-9-]*")) throw ApiException.bad("Slug can use lowercase letters, numbers and dashes only");
            }
            case "brands", "warehouses" -> required(body, create, "name", "Name");
            case "suppliers" -> {
                required(body, create, "name", "Supplier name");
                String email = text(body.get("email"));
                if (email != null && !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) throw ApiException.bad("Enter a valid supplier email");
            }
            case "digital_services" -> {
                required(body, create, "name", "Service name");
                required(body, create, "description", "Description");
                nonNegative(body, "price", "Starting price");
                url(body, "officialUrl", "Official link");
            }
            case "advertising_campaigns" -> {
                required(body, create, "name", "Campaign name");
                required(body, create, "headline", "Headline");
                required(body, create, "placement", "Placement");
                url(body, "imageUrl", "Banner image URL");
            }
            case "cms_content" -> {
                required(body, create, "slot", "Slot");
                required(body, create, "title", "Title");
                url(body, "imageUrl", "Banner image URL");
            }
            case "promotions" -> {
                required(body, create, "name", "Promotion name");
                required(body, create, "kind", "Kind");
                required(body, create, "value", "Value");
                nonNegative(body, "value", "Value");
                nonNegative(body, "minOrder", "Minimum order");
            }
            default -> { }
        }
    }

    private static void required(Map<String, Object> body, boolean create, String key, String label) {
        if (!create) return;
        Object v = body.get(key);
        if (v == null || String.valueOf(v).isBlank()) throw ApiException.bad(label + " is required");
    }

    private static void nonNegative(Map<String, Object> body, String key, String label) {
        Object raw = body.get(key);
        if (raw == null || String.valueOf(raw).isBlank()) return;
        Double n = num(raw);
        if (n == null) throw ApiException.bad(label + " must be a number");
        if (n < 0) throw ApiException.bad(label + " cannot be negative");
    }

    private static void url(Map<String, Object> body, String key, String label) {
        String v = text(body.get(key));
        if (v != null && !v.matches("^https?://[^\\s]+$")) throw ApiException.bad(label + " must start with http:// or https://");
    }

    private static String text(Object v) {
        if (v == null) return null;
        String s = String.valueOf(v).trim();
        return s.isEmpty() ? null : s;
    }

    private static Double num(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.doubleValue();
        try {
            return Double.parseDouble(String.valueOf(v));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** On create, empty values are left out so that column defaults apply. On update they clear the column. */
    private void collect(Resource r, Map<String, Object> body, List<String> cols, List<Object> args, boolean keepEmpty) {
        for (String col : r.columns()) {
            String key = camel(col);
            if (!body.containsKey(key)) continue;
            Object v = body.get(key);
            if (v instanceof String s && s.isBlank()) v = null;
            if (v == null && !keepEmpty) continue;
            cols.add(col);
            args.add(v);
        }
    }

    private Map<String, Object> row(Resource r, long id) {
        String select = r.table().equals("products") ? "id," + String.join(",", r.columns()) : "*";
        return db.one("SELECT " + select + " FROM " + r.table() + " WHERE id=?", id);
    }

    private static String camel(String col) {
        String[] p = col.split("_");
        StringBuilder b = new StringBuilder(p[0]);
        for (int i = 1; i < p.length; i++) b.append(Character.toUpperCase(p[i].charAt(0))).append(p[i].substring(1));
        return b.toString();
    }

    private static Resource resource(String name) {
        Resource r = Resource.ALL.get(name);
        if (r == null) throw ApiException.notFound();
        return r;
    }

    private static void require(AuthUser user, String permission) {
        if (permission == null || !user.can(permission)) throw ApiException.forbidden();
    }
}
