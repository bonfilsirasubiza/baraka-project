package rw.baraka.catalog;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import rw.baraka.auth.AuthUser;
import rw.baraka.common.ApiException;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Db;
import rw.baraka.common.FileStore;
import rw.baraka.common.Hashing;

@RestController
@RequestMapping("/api/v1")
public class CatalogController {
    private static final Logger log = LoggerFactory.getLogger(CatalogController.class);
    /** Public columns only. purchase_cost and supplier are never exposed. */
    private static final String CARD = "SELECT p.id,p.sku,p.name,p.price,p.discount_price,p.condition,p.warranty_months,p.image_url,"
            + "p.featured,p.demo,c.name AS category,b.name AS brand,"
            + "(SELECT coalesce(sum(on_hand-reserved),0) FROM inventory_balances i WHERE i.product_id=p.id) AS available,"
            + "(SELECT round(avg(rating),1) FROM reviews r WHERE r.product_id=p.id) AS rating";
    private static final String FROM = "FROM products p JOIN categories c ON c.id=p.category_id LEFT JOIN brands b ON b.id=p.brand_id "
            + "WHERE p.published AND p.active";

    public record Review(@Min(1) @Max(5) int rating, @Size(max = 1000) String comment) {
    }

    public record AdEvent(@NotBlank String type) {
    }

    public record Subscribe(@NotBlank @Email String email, boolean consent) {
    }

    private final Db db;
    private final FileStore files;

    public CatalogController(Db db, FileStore files) {
        this.db = db;
        this.files = files;
    }

    @GetMapping("/products")
    public ApiResponse<Map<String, Object>> products(@RequestParam(defaultValue = "") String q,
            @RequestParam(required = false) Long category, @RequestParam(required = false) Long brand,
            @RequestParam(required = false) BigDecimal minPrice, @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String condition, @RequestParam(defaultValue = "false") boolean inStock,
            @RequestParam(required = false) Integer minRating, @RequestParam(defaultValue = "new") String sort,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "12") int size) {
        try {
            return ApiResponse.ok(productPage(q, category, brand, minPrice, maxPrice, condition, inStock, minRating, sort, page, size, false));
        } catch (DataAccessException e) {
            if (!q.isBlank() && Db.isSearchExtensionFailure(e)) {
                log.warn("pg_trgm search is not available; retrying with a simple text match");
                try {
                    return ApiResponse.ok(productPage(q, category, brand, minPrice, maxPrice, condition, inStock, minRating, sort, page, size, true));
                } catch (DataAccessException again) {
                    log.error("Product search failed even without pg_trgm", again);
                    throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Search is not available right now. Please try again later.");
                }
            }
            throw e;
        }
    }

    /** Builds and runs the product list query. simpleSearch avoids the optional pg_trgm index. */
    private Map<String, Object> productPage(String q, Long category, Long brand, BigDecimal minPrice, BigDecimal maxPrice,
            String condition, boolean inStock, Integer minRating, String sort, int page, int size, boolean simpleSearch) {
        StringBuilder from = new StringBuilder(FROM);
        List<Object> args = new ArrayList<>();
        if (!q.isBlank()) {
            if (simpleSearch) {
                from.append(" AND (p.search @@ websearch_to_tsquery('simple', ?) OR strpos(lower(p.name), lower(?)) > 0)");
                args.add(q);
                args.add(q.trim());
            } else {
                from.append(" AND (p.search @@ websearch_to_tsquery('simple', ?) OR p.name ILIKE ?)");
                args.add(q);
                args.add("%" + q.trim() + "%");
            }
        }
        if (category != null) {
            from.append(" AND (p.category_id=? OR c.parent_id=?)");
            args.add(category);
            args.add(category);
        }
        if (brand != null) {
            from.append(" AND p.brand_id=?");
            args.add(brand);
        }
        if (minPrice != null) {
            from.append(" AND coalesce(p.discount_price,p.price)>=?");
            args.add(minPrice);
        }
        if (maxPrice != null) {
            from.append(" AND coalesce(p.discount_price,p.price)<=?");
            args.add(maxPrice);
        }
        if (condition != null && !condition.isBlank()) {
            from.append(" AND p.condition=?");
            args.add(condition);
        }
        if (inStock) from.append(" AND EXISTS(SELECT 1 FROM inventory_balances i WHERE i.product_id=p.id AND i.on_hand>i.reserved)");
        if (minRating != null) {
            from.append(" AND (SELECT avg(rating) FROM reviews r WHERE r.product_id=p.id)>=?");
            args.add(minRating);
        }
        String order = switch (sort) {
            case "price_asc" -> "coalesce(p.discount_price,p.price) ASC";
            case "price_desc" -> "coalesce(p.discount_price,p.price) DESC";
            case "name" -> "p.name ASC";
            case "popular" -> "(SELECT coalesce(sum(oi.quantity),0) FROM order_items oi JOIN invoices v ON v.order_id=oi.order_id WHERE oi.product_id=p.id) DESC, p.id DESC";
            case "rating" -> "(SELECT coalesce(avg(r.rating),0) FROM reviews r WHERE r.product_id=p.id) DESC, p.id DESC";
            default -> "p.created_at DESC, p.id DESC";
        };
        return db.page(CARD, from.toString(), order, page, size, args);
    }

    @GetMapping("/products/{id}")
    public ApiResponse<Map<String, Object>> product(@PathVariable long id) {
        Map<String, Object> p = db.one(CARD + ",p.description,p.specifications,p.category_id " + FROM + " AND p.id=?", id);
        p.put("images", db.list("SELECT url FROM product_images WHERE product_id=? ORDER BY sort_order", id));
        p.put("related", db.list(CARD + " " + FROM + " AND p.category_id=? AND p.id<>? LIMIT 4", p.get("categoryId"), id));
        p.put("reviews", db.list("SELECT r.rating,r.comment,split_part(u.full_name,' ',1) AS author,r.created_at FROM reviews r "
                + "JOIN users u ON u.id=r.user_id WHERE r.product_id=? ORDER BY r.id DESC LIMIT 20", id));
        return ApiResponse.ok(p);
    }

    @PostMapping("/products/{id}/reviews")
    public ApiResponse<Void> review(@PathVariable long id, @Valid @RequestBody Review r, @AuthenticationPrincipal AuthUser user) {
        Long bought = db.value(Long.class, "SELECT count(*) FROM order_items i JOIN orders o ON o.id=i.order_id "
                + "WHERE i.product_id=? AND o.customer_id=? AND o.status='DELIVERED'", id, user.id());
        if (bought == null || bought == 0) throw ApiException.bad("Only customers who received this product can review it");
        db.update("INSERT INTO reviews(product_id,user_id,rating,comment) VALUES(?,?,?,?) "
                + "ON CONFLICT(product_id,user_id) DO UPDATE SET rating=excluded.rating, comment=excluded.comment", id, user.id(), r.rating(), r.comment());
        return ApiResponse.done("Thank you for your review");
    }

    @GetMapping("/public/store")
    public ApiResponse<Map<String, Object>> store() {
        String live = " AND now()>=a.starts_at AND (a.ends_at IS NULL OR now()<a.ends_at)";
        Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("categories", db.list("SELECT id,name,slug,parent_id FROM categories WHERE active ORDER BY sort_order,name"));
        out.put("brands", db.list("SELECT id,name FROM brands WHERE active ORDER BY name"));
        out.put("zones", db.list("SELECT id,name,district,fee,free_over,eta_days,cod_allowed FROM delivery_zones WHERE active ORDER BY fee"));
        out.put("services", db.list("SELECT id,name,institution,description,price,official_url FROM digital_services WHERE active ORDER BY name"));
        out.put("featured", db.list(CARD + " " + FROM + " AND p.featured ORDER BY p.id DESC LIMIT 8"));
        out.put("latest", db.list(CARD + " " + FROM + " ORDER BY p.created_at DESC,p.id DESC LIMIT 8"));
        out.put("bestSellers", db.list(CARD + " " + FROM + " AND EXISTS(SELECT 1 FROM order_items oi JOIN invoices v ON v.order_id=oi.order_id "
                + "WHERE oi.product_id=p.id) ORDER BY (SELECT sum(quantity) FROM order_items oi JOIN invoices v ON v.order_id=oi.order_id "
                + "WHERE oi.product_id=p.id) DESC LIMIT 8"));
        out.put("content", db.list("SELECT slot,title,body,image_url FROM cms_content WHERE active ORDER BY sort_order"));
        out.put("ads", db.list("SELECT a.id,a.headline,a.message,a.image_url,a.placement,a.product_id FROM advertising_campaigns a "
                + "WHERE a.status='PUBLISHED'" + live + " ORDER BY a.priority DESC LIMIT 10"));
        // Automatic, code-less offers only: these apply at checkout without a coupon code, so the shop may show their countdown.
        out.put("promotions", db.list("SELECT id,name,kind,value,scope,min_order,max_discount,starts_at,ends_at FROM promotions "
                + "WHERE active AND code IS NULL AND now()>=starts_at AND (ends_at IS NULL OR now()<ends_at) "
                + "ORDER BY priority DESC, ends_at NULLS LAST LIMIT 6"));
        out.put("stats", Map.of(
                "customers", db.value(Long.class, "SELECT count(*) FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE r.code='CUSTOMER'"),
                "servicesDone", db.value(Long.class, "SELECT count(*) FROM service_requests WHERE status='COMPLETED'"),
                "products", db.value(Long.class, "SELECT count(*) FROM products WHERE published AND active")));
        out.put("productsTotal", out.get("stats") instanceof Map<?, ?> m ? m.get("products") : 0);
        out.put("settings", db.list("SELECT key,value FROM system_settings WHERE key IN ('business_name','business_address','business_phone')"));
        return ApiResponse.ok(out);
    }

    /** First-party ad tracking: one event per visitor per day, bots ignored, no raw IP stored. */
    @PostMapping("/public/ads/{id}/events")
    public ApiResponse<Void> adEvent(@PathVariable long id, @Valid @RequestBody AdEvent e, HttpServletRequest req) {
        String agent = String.valueOf(req.getHeader("User-Agent"));
        if (!agent.toLowerCase().matches(".*(bot|crawl|spider|headless).*")) {
            String visitor = Hashing.sha256(req.getRemoteAddr() + "|" + agent + "|" + LocalDate.now());
            db.update("INSERT INTO advertisement_events(campaign_id,type,visitor_hash) SELECT id,?,? FROM advertising_campaigns "
                    + "WHERE id=? AND status='PUBLISHED' ON CONFLICT DO NOTHING", e.type(), visitor, id);
        }
        return ApiResponse.done("ok");
    }

    @PostMapping("/public/newsletter")
    public ApiResponse<Void> subscribe(@Valid @RequestBody Subscribe s) {
        if (!s.consent()) throw ApiException.bad("Please tick the consent box");
        db.update("INSERT INTO newsletter_subscribers(email) VALUES(lower(?::text)) ON CONFLICT(email) DO UPDATE SET unsubscribed_at=NULL, consented_at=now()", s.email());
        return ApiResponse.done("Subscribed");
    }

    @PostMapping("/public/newsletter/unsubscribe")
    public ApiResponse<Void> unsubscribe(@Valid @RequestBody Subscribe s) {
        db.update("UPDATE newsletter_subscribers SET unsubscribed_at=now() WHERE email=lower(?::text)", s.email());
        return ApiResponse.done("Unsubscribed");
    }

    @GetMapping("/public/images/{name}")
    public ResponseEntity<byte[]> image(@PathVariable String name) {
        MediaType type = name.endsWith(".png") ? MediaType.IMAGE_PNG : name.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok().contentType(type).cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(30))).body(files.read("images", name));
    }

    @PostMapping("/admin/images")
    @PreAuthorize("hasAnyAuthority('PRODUCT_UPDATE','CONTENT_MANAGE','ADVERTISEMENT_MANAGE')")
    public ApiResponse<Map<String, String>> upload(@RequestParam("file") MultipartFile file) {
        return ApiResponse.ok(Map.of("url", "/api/v1/public/images/" + files.save("images", file, false).name()));
    }

    @GetMapping("/wishlist")
    public ApiResponse<List<Map<String, Object>>> wishlist(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(db.list(CARD + " " + FROM + " AND p.id IN (SELECT product_id FROM wishlist_items WHERE user_id=?)", user.id()));
    }

    @PutMapping("/wishlist/{id}")
    public ApiResponse<Void> wish(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        db.update("INSERT INTO wishlist_items VALUES(?,?) ON CONFLICT DO NOTHING", user.id(), id);
        return ApiResponse.done("Saved to wishlist");
    }

    @DeleteMapping("/wishlist/{id}")
    public ApiResponse<Void> unwish(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        db.update("DELETE FROM wishlist_items WHERE user_id=? AND product_id=?", user.id(), id);
        return ApiResponse.done("Removed");
    }
}
