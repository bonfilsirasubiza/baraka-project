package rw.baraka.inventory;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.auth.AuthUser;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Audit;
import rw.baraka.common.Db;

@RestController
@RequestMapping("/api/v1/admin/inventory")
public class InventoryController {
    public record StockIn(long productId, long warehouseId, @Positive int quantity, @Positive BigDecimal unitCost, Long supplierId,
                          String reference, String serialNumbers, @NotBlank String reason) {
    }

    public record StockOut(long productId, long warehouseId, @Positive int quantity,
                           @NotBlank @Pattern(regexp = "DAMAGE|INTERNAL_USE|ADJUSTMENT") String type, @NotBlank String reason) {
    }

    public record Count(long productId, long warehouseId, @Min(0) int counted, @NotBlank String reason) {
    }

    public record Transfer(long productId, long fromWarehouse, long toWarehouse, @Positive int quantity) {
    }

    public record Decision(boolean approve) {
    }

    public record Receive(@Positive int quantity) {
    }

    private final Db db;
    private final Audit audit;

    public InventoryController(Db db, Audit audit) {
        this.db = db;
        this.audit = audit;
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('STOCK_IN','STOCK_OUT','PRODUCT_READ')")
    public ApiResponse<Map<String, Object>> overview(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page) {
        return ApiResponse.ok(Map.of(
                "balances", db.page("SELECT b.product_id,b.warehouse_id,p.sku,p.name,w.name AS warehouse,b.on_hand,b.reserved,b.on_hand-b.reserved AS available,"
                                + "b.on_hand<=p.min_stock AS low",
                        "FROM inventory_balances b JOIN products p ON p.id=b.product_id JOIN warehouses w ON w.id=b.warehouse_id WHERE p.name ILIKE ?",
                        "p.name,w.name", page, 50, List.of("%" + q + "%")),
                "products", db.list("SELECT id,sku,name FROM products WHERE active ORDER BY name"),
                "warehouses", db.list("SELECT id,name FROM warehouses WHERE active ORDER BY name"),
                "transfers", db.list("SELECT t.id,p.name,a.name AS source,z.name AS target,t.quantity,t.status FROM stock_transfers t "
                        + "JOIN products p ON p.id=t.product_id JOIN warehouses a ON a.id=t.from_warehouse JOIN warehouses z ON z.id=t.to_warehouse ORDER BY t.id DESC LIMIT 30"),
                "movements", db.list("SELECT m.created_at,p.name,w.name AS warehouse,m.type,m.quantity,m.reason,m.reference,u.email AS by_user FROM stock_movements m "
                        + "JOIN products p ON p.id=m.product_id JOIN warehouses w ON w.id=m.warehouse_id LEFT JOIN users u ON u.id=m.actor_id ORDER BY m.id DESC LIMIT 50")));
    }

    @PostMapping("/stock-in")
    @PreAuthorize("hasAuthority('STOCK_IN')")
    @Transactional
    public ApiResponse<Void> in(@Valid @RequestBody StockIn s, @AuthenticationPrincipal AuthUser user) {
        db.update("INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,unit_cost,supplier_id,reference,serial_numbers,reason,actor_id) "
                        + "VALUES(?,?,?,'PURCHASE',?,?,?,?,?,?)", s.productId(), s.warehouseId(), s.quantity(), s.unitCost(), s.supplierId(),
                s.reference(), s.serialNumbers(), s.reason(), user.id());
        audit.log(user.id(), "STOCK_IN", "product", s.productId(), null, s);
        return ApiResponse.done("Stock received");
    }

    @PostMapping("/stock-out")
    @PreAuthorize("hasAuthority('STOCK_OUT')")
    @Transactional
    public ApiResponse<Void> out(@Valid @RequestBody StockOut s, @AuthenticationPrincipal AuthUser user) {
        db.update("INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,reason,actor_id) VALUES(?,?,?,?,?,?)",
                s.productId(), s.warehouseId(), -s.quantity(), s.type(), s.reason(), user.id());
        audit.log(user.id(), "STOCK_OUT", "product", s.productId(), null, s);
        return ApiResponse.done("Stock removed");
    }

    /** Physical count: the variance is posted as an adjustment by someone allowed to approve it. */
    @PostMapping("/reconcile")
    @PreAuthorize("hasAuthority('STOCK_TRANSFER_APPROVE')")
    @Transactional
    public ApiResponse<Map<String, Object>> reconcile(@Valid @RequestBody Count c, @AuthenticationPrincipal AuthUser user) {
        db.update("INSERT INTO inventory_balances(product_id,warehouse_id) VALUES(?,?) ON CONFLICT DO NOTHING", c.productId(), c.warehouseId());
        Integer system = db.value(Integer.class, "SELECT on_hand FROM inventory_balances WHERE product_id=? AND warehouse_id=? FOR UPDATE",
                c.productId(), c.warehouseId());
        int variance = c.counted() - system;
        if (variance != 0) {
            db.update("INSERT INTO stock_movements(product_id,warehouse_id,quantity,type,reference,reason,actor_id) VALUES(?,?,?,'ADJUSTMENT','COUNT',?,?)",
                    c.productId(), c.warehouseId(), variance, c.reason(), user.id());
        }
        audit.log(user.id(), "STOCK_COUNT", "product", c.productId(), Map.of("system", system), c);
        return ApiResponse.ok(Map.of("variance", variance));
    }

    @PostMapping("/transfers")
    @PreAuthorize("hasAuthority('STOCK_OUT')")
    public ApiResponse<Void> transfer(@Valid @RequestBody Transfer t, @AuthenticationPrincipal AuthUser user) {
        db.update("INSERT INTO stock_transfers(product_id,from_warehouse,to_warehouse,quantity,requested_by) VALUES(?,?,?,?,?)",
                t.productId(), t.fromWarehouse(), t.toWarehouse(), t.quantity(), user.id());
        return ApiResponse.done("Transfer requested. Another person must approve it");
    }

    @PostMapping("/transfers/{id}/decision")
    @PreAuthorize("hasAuthority('STOCK_TRANSFER_APPROVE')")
    @Transactional
    public ApiResponse<Void> decide(@PathVariable long id, @RequestBody Decision d, @AuthenticationPrincipal AuthUser user) {
        db.call("SELECT decide_transfer(?,?,?)", id, d.approve(), user.id());
        audit.log(user.id(), d.approve() ? "TRANSFER_APPROVED" : "TRANSFER_REJECTED", "transfer", id, null, null);
        return ApiResponse.done("Saved");
    }

    @PostMapping("/purchases/{id}/receive")
    @PreAuthorize("hasAuthority('STOCK_IN')")
    @Transactional
    public ApiResponse<Void> receive(@PathVariable long id, @Valid @RequestBody Receive r, @AuthenticationPrincipal AuthUser user) {
        db.call("SELECT receive_purchase(?,?,?)", id, r.quantity(), user.id());
        audit.log(user.id(), "GOODS_RECEIVED", "purchase_order", id, null, r);
        return ApiResponse.done("Goods received into stock");
    }
}
