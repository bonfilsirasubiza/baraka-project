package rw.baraka.order;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Font;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.auth.AuthUser;
import rw.baraka.common.ApiException;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Audit;
import rw.baraka.common.Db;
import rw.baraka.common.Hashing;

@RestController
@RequestMapping("/api/v1")
public class OrderController {
    private static final String PHONE = "^\\+2507[0-9]{8}$";
    private static final Set<String> MANUAL_STATUSES = Set.of("PROCESSING", "READY_FOR_PICKUP", "DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED");

    public record Item(long productId, @Min(1) int quantity) {
    }

    public record Checkout(@NotEmpty List<@Valid Item> items, @NotBlank String contactName,
                           @NotBlank @Pattern(regexp = PHONE) String contactPhone, @NotBlank String paymentMethod,
                           Long zoneId, String address, String coupon) {
    }

    public record PosSale(@NotEmpty List<@Valid Item> items, String contactName, String contactPhone,
                          @NotBlank String paymentMethod, String coupon) {
    }

    public record NewStatus(@NotBlank String status) {
    }

    public record ReturnLine(long itemId, @Min(1) int quantity) {
    }

    public record Return(@NotEmpty List<@Valid ReturnLine> items, boolean restock) {
    }

    private final Db db;
    private final Audit audit;
    private final ObjectMapper json;

    public OrderController(Db db, Audit audit, ObjectMapper json) {
        this.db = db;
        this.audit = audit;
        this.json = json;
    }

    @PostMapping("/orders/checkout")
    @Transactional
    public ApiResponse<Map<String, Object>> checkout(@Valid @RequestBody Checkout c,
            @RequestHeader("Idempotency-Key") String key, @AuthenticationPrincipal AuthUser user) {
        // Scope the key to the caller so one customer can never read another's order with it.
        Long id = db.value(Long.class, "SELECT place_order(?,?,?,?::jsonb,?,?,?,?,?)", user.id(), c.contactName(),
                c.contactPhone(), write(c.items()), c.paymentMethod(), c.zoneId(), c.address(), c.coupon(), Hashing.sha256(user.id() + ":" + key));
        return ApiResponse.ok(detail(id));
    }

    @GetMapping("/orders")
    public ApiResponse<List<Map<String, Object>>> mine(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(db.list("SELECT id,number,status,payment_status,total,created_at FROM orders WHERE customer_id=? ORDER BY id DESC LIMIT 100", user.id()));
    }

    @GetMapping("/orders/{id}")
    public ApiResponse<Map<String, Object>> get(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        boolean owner = owns(id, user);
        if (!owner && !user.can("ORDER_MANAGE")) throw ApiException.notFound();
        Map<String, Object> o = detail(id);
        if (owner) {
            db.list("SELECT otp_code,status FROM deliveries WHERE order_id=?", id).forEach(d -> {
                o.put("deliveryStatus", d.get("status"));
                o.put("deliveryCode", d.get("otpCode"));
            });
        }
        return ApiResponse.ok(o);
    }

    @PostMapping("/orders/{id}/cancel")
    @Transactional
    public ApiResponse<Void> cancel(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        boolean staff = user.can("ORDER_MANAGE");
        if (!staff && !owns(id, user)) throw ApiException.notFound();
        String status = db.value(String.class, "SELECT status FROM orders WHERE id=?", id);
        if (!staff && !"PENDING".equals(status) && !"CONFIRMED".equals(status)) {
            throw ApiException.bad("This order can no longer be cancelled online. Contact support");
        }
        db.call("SELECT cancel_order(?,?)", id, user.id());
        audit.log(user.id(), "ORDER_CANCEL", "order", id, Map.of("status", String.valueOf(status)), null);
        return ApiResponse.done("Order cancelled");
    }

    @PostMapping("/orders/{id}/return-request")
    @Transactional
    public ApiResponse<Void> requestReturn(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        if (!owns(id, user)) throw ApiException.notFound();
        setActor(user);
        db.update("UPDATE orders SET status='RETURN_REQUESTED', updated_at=now() WHERE id=?", id);
        return ApiResponse.done("Return requested");
    }

    @GetMapping("/orders/{id}/invoice.pdf")
    public ResponseEntity<byte[]> invoice(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        if (!owns(id, user) && !user.can("ORDER_MANAGE") && !user.can("FINANCE_READ")) throw ApiException.notFound();
        Map<String, Object> o = detail(id);
        if (o.get("invoiceNumber") == null) throw ApiException.bad("An invoice is issued once the order is confirmed");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document();
        try {
            PdfWriter.getInstance(doc, out);
        } catch (DocumentException e) {
            throw new IllegalStateException(e);
        }
        doc.open();
        String business = db.value(String.class, "SELECT setting('business_name','BARAKA RWANDA')");
        String address = db.value(String.class, "SELECT setting('business_address','')");
        doc.add(new Paragraph(business, new Font(Font.HELVETICA, 18, Font.BOLD)));
        doc.add(new Paragraph(address));
        doc.add(new Paragraph("Invoice " + o.get("invoiceNumber") + "   Order " + o.get("number")));
        doc.add(new Paragraph("Customer: " + o.get("contactName") + " " + o.get("contactPhone")));
        doc.add(new Paragraph(" "));
        PdfPTable t = new PdfPTable(new float[]{5, 1, 2, 2});
        t.setWidthPercentage(100);
        for (String h : new String[]{"Item", "Qty", "Unit RWF", "Line RWF"}) t.addCell(h);
        for (Object row : (List<?>) o.get("items")) {
            Map<?, ?> i = (Map<?, ?>) row;
            t.addCell(String.valueOf(i.get("name")));
            t.addCell(String.valueOf(i.get("quantity")));
            t.addCell(money(i.get("unitPrice")));
            t.addCell(money(i.get("lineTotal")));
        }
        doc.add(t);
        doc.add(new Paragraph("Subtotal: RWF " + money(o.get("subtotal"))));
        doc.add(new Paragraph("Discount: RWF " + money(o.get("discount"))));
        doc.add(new Paragraph("Delivery: RWF " + money(o.get("deliveryFee"))));
        doc.add(new Paragraph("Total: RWF " + money(o.get("total")), new Font(Font.HELVETICA, 14, Font.BOLD)));
        doc.add(new Paragraph("VAT included: RWF " + money(o.get("tax")) + "   Payment: " + o.get("paymentStatus")));
        doc.close();
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=invoice-" + o.get("invoiceNumber") + ".pdf")
                .body(out.toByteArray());
    }

    @GetMapping("/admin/orders")
    @PreAuthorize("hasAuthority('ORDER_MANAGE')")
    public ApiResponse<Map<String, Object>> all(@RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "") String status, @RequestParam(defaultValue = "0") int page) {
        List<Object> args = new ArrayList<>(List.of("%" + q + "%", "%" + q + "%"));
        String from = "FROM orders WHERE (number ILIKE ? OR contact_name ILIKE ?)";
        if (!status.isBlank()) {
            from += " AND status=?";
            args.add(status);
        }
        return ApiResponse.ok(db.page("SELECT id,number,contact_name,contact_phone,channel,status,payment_method,payment_status,total,zone_id,created_at",
                from, "id DESC", page, 20, args));
    }

    @PostMapping("/admin/orders/{id}/confirm")
    @PreAuthorize("hasAuthority('ORDER_MANAGE')")
    @Transactional
    public ApiResponse<Void> confirm(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        Map<String, Object> o = db.one("SELECT payment_method,payment_status FROM orders WHERE id=?", id);
        if (!"COD".equals(o.get("paymentMethod")) && !"CASH".equals(o.get("paymentMethod")) && !"PAID".equals(o.get("paymentStatus"))) {
            throw ApiException.bad("Online orders are confirmed by a verified payment");
        }
        db.call("SELECT confirm_order(?,?)", id, user.id());
        audit.log(user.id(), "ORDER_CONFIRM", "order", id, null, null);
        return ApiResponse.done("Order confirmed");
    }

    @PostMapping("/admin/orders/{id}/status")
    @PreAuthorize("hasAuthority('ORDER_MANAGE')")
    @Transactional
    public ApiResponse<Void> status(@PathVariable long id, @Valid @RequestBody NewStatus s, @AuthenticationPrincipal AuthUser user) {
        if (!MANUAL_STATUSES.contains(s.status())) throw ApiException.bad("Use the dedicated action for this status");
        boolean delivery = db.one("SELECT zone_id FROM orders WHERE id=?", id).get("zoneId") != null;
        if (delivery && !s.status().equals("PROCESSING")) throw ApiException.bad("Delivery orders move through the delivery screens");
        setActor(user);
        db.update("UPDATE orders SET status=?, updated_at=now() WHERE id=?", s.status(), id);
        audit.log(user.id(), "ORDER_STATUS", "order", id, null, s);
        return ApiResponse.done("Status updated");
    }

    @PostMapping("/admin/orders/{id}/return")
    @PreAuthorize("hasAuthority('ORDER_MANAGE')")
    @Transactional
    public ApiResponse<Void> processReturn(@PathVariable long id, @Valid @RequestBody Return r, @AuthenticationPrincipal AuthUser user) {
        db.call("SELECT return_order_items(?,?::jsonb,?,?)", id, write(r.items()), r.restock(), user.id());
        audit.log(user.id(), "ORDER_RETURN", "order", id, null, r);
        return ApiResponse.done("Return recorded. The refund is waiting for approval");
    }

    /** Counter sale: order, payment, stock and receipt in one transaction. */
    @PostMapping("/admin/pos")
    @PreAuthorize("hasAuthority('ORDER_MANAGE') and hasAuthority('PAYMENT_RECORD')")
    @Transactional
    public ApiResponse<Map<String, Object>> pos(@Valid @RequestBody PosSale s, @RequestHeader("Idempotency-Key") String key,
            @AuthenticationPrincipal AuthUser user) {
        if (!Set.of("CASH", "MTN_MOMO", "AIRTEL_MONEY").contains(s.paymentMethod())) throw ApiException.bad("Unsupported counter payment method");
        String name = s.contactName() == null || s.contactName().isBlank() ? "Walk-in customer" : s.contactName();
        Long id = db.value(Long.class, "SELECT place_order(NULL,?,?,?::jsonb,?,NULL,NULL,?,?,'POS',?)", name,
                s.contactPhone() == null ? "" : s.contactPhone(), write(s.items()), s.paymentMethod(), s.coupon(),
                Hashing.sha256("pos:" + user.id() + ":" + key), user.id());
        if ("PENDING".equals(db.value(String.class, "SELECT status FROM orders WHERE id=?", id))) {
            Long payment = db.value(Long.class, "INSERT INTO payments(order_id,reference,method,amount) SELECT id,'POS-'||number,payment_method,total "
                    + "FROM orders WHERE id=? RETURNING id", id);
            db.call("SELECT settle_payment(?,?)", payment, user.id());
            setActor(user);
            for (String next : new String[]{"PROCESSING", "READY_FOR_PICKUP", "DELIVERED"}) {
                db.update("UPDATE orders SET status=? WHERE id=?", next, id);
            }
            audit.log(user.id(), "POS_SALE", "order", id, null, null);
        }
        return ApiResponse.ok(detail(id));
    }

    private Map<String, Object> detail(long id) {
        Map<String, Object> o = db.one("SELECT o.id,o.number,o.contact_name,o.contact_phone,o.channel,o.status,o.payment_method,o.payment_status,"
                + "o.subtotal,o.discount,o.tax,o.delivery_fee,o.total,o.zone_id,o.address,o.created_at,i.number AS invoice_number "
                + "FROM orders o LEFT JOIN invoices i ON i.order_id=o.id WHERE o.id=?", id);
        o.put("items", db.list("SELECT id,product_id,name,quantity,returned_qty,unit_price,discount,unit_price*quantity-discount AS line_total "
                + "FROM order_items WHERE order_id=? ORDER BY id", id));
        o.put("history", db.list("SELECT to_status,created_at FROM order_status_history WHERE order_id=? ORDER BY id", id));
        return o;
    }

    private boolean owns(long orderId, AuthUser user) {
        Long n = db.value(Long.class, "SELECT count(*) FROM orders WHERE id=? AND customer_id=?", orderId, user.id());
        return n != null && n == 1;
    }

    private void setActor(AuthUser user) {
        db.call("SELECT set_config('app.actor', ?, true)", String.valueOf(user.id()));
    }

    private String write(Object o) {
        try {
            return json.writeValueAsString(o);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String money(Object v) {
        return v == null ? "0" : String.format("%,.0f", ((Number) v).doubleValue());
    }
}
