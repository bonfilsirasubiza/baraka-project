package rw.baraka.report;

import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.auth.AuthUser;
import rw.baraka.common.ApiException;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Db;

@RestController
@RequestMapping("/api/v1/admin")
public class ReportController {
    /** range=true means the query takes (from, to) dates. */
    private record Report(String permission, boolean range, String sql) {
    }

    private static final String DAY = " AT TIME ZONE 'Africa/Kigali')::date BETWEEN ?::date AND ?::date";
    private static final Map<String, Report> REPORTS = new LinkedHashMap<>();

    static {
        REPORTS.put("finance", new Report("FINANCE_READ", true, "SELECT metric,amount FROM finance_summary(?::date,?::date)"));
        REPORTS.put("sales", new Report("FINANCE_READ", true, "SELECT (i.issued_at AT TIME ZONE 'Africa/Kigali')::date AS day,count(*) AS orders,sum(o.total) AS total,sum(o.discount) AS discounts FROM orders o JOIN invoices i ON i.order_id=o.id WHERE o.status<>'CANCELLED' AND (i.issued_at" + DAY + " GROUP BY 1 ORDER BY 1"));
        REPORTS.put("orders", new Report("ORDER_MANAGE", true, "SELECT number,contact_name,status,payment_status,total,created_at FROM orders WHERE (created_at" + DAY + " ORDER BY id"));
        REPORTS.put("payments", new Report("FINANCE_READ", true, "SELECT p.reference,o.number,p.method,p.amount,p.status,p.created_at FROM payments p JOIN orders o ON o.id=p.order_id WHERE (p.created_at" + DAY + " ORDER BY p.id"));
        REPORTS.put("refunds", new Report("FINANCE_READ", true, "SELECT o.number,r.amount,r.reason,r.status,r.created_at FROM refunds r JOIN orders o ON o.id=r.order_id WHERE (r.created_at" + DAY + " ORDER BY r.id"));
        REPORTS.put("expenses", new Report("FINANCE_READ", true, "SELECT category,amount,spent_on,reference,status FROM expenses WHERE spent_on BETWEEN ?::date AND ?::date ORDER BY spent_on"));
        REPORTS.put("products", new Report("FINANCE_READ", true, "SELECT i.name,sum(i.quantity-i.returned_qty) AS units,sum(i.unit_price*i.quantity-i.discount) AS sales,sum(i.unit_cost*(i.quantity-i.returned_qty)) AS cost FROM order_items i JOIN invoices v ON v.order_id=i.order_id JOIN orders o ON o.id=i.order_id WHERE o.status<>'CANCELLED' AND (v.issued_at" + DAY + " GROUP BY i.name ORDER BY sales DESC"));
        REPORTS.put("categories", new Report("FINANCE_READ", true, "SELECT c.name,sum(i.quantity-i.returned_qty) AS units,sum(i.unit_price*i.quantity-i.discount) AS sales FROM order_items i JOIN products p ON p.id=i.product_id JOIN categories c ON c.id=p.category_id JOIN invoices v ON v.order_id=i.order_id JOIN orders o ON o.id=i.order_id WHERE o.status<>'CANCELLED' AND (v.issued_at" + DAY + " GROUP BY c.name ORDER BY sales DESC"));
        REPORTS.put("stock", new Report("REPORT_EXPORT", false, "SELECT p.sku,p.name,w.name AS warehouse,b.on_hand,b.reserved,b.avg_cost,b.on_hand*b.avg_cost AS value FROM inventory_balances b JOIN products p ON p.id=b.product_id JOIN warehouses w ON w.id=b.warehouse_id ORDER BY p.name"));
        REPORTS.put("stock-movements", new Report("REPORT_EXPORT", true, "SELECT m.created_at,p.name,w.name AS warehouse,m.type,m.quantity,m.reason,m.reference FROM stock_movements m JOIN products p ON p.id=m.product_id JOIN warehouses w ON w.id=m.warehouse_id WHERE (m.created_at" + DAY + " ORDER BY m.id"));
        REPORTS.put("stock-flow", new Report("REPORT_EXPORT", true, "SELECT p.sku,p.name,coalesce(sum(m.quantity) FILTER (WHERE m.quantity>0),0) AS stock_in,coalesce(-sum(m.quantity) FILTER (WHERE m.quantity<0),0) AS stock_out,coalesce((SELECT sum(b.on_hand) FROM inventory_balances b WHERE b.product_id=p.id),0) AS balance FROM products p LEFT JOIN stock_movements m ON m.product_id=p.id AND (m.created_at" + DAY + " GROUP BY p.id,p.sku,p.name ORDER BY p.name"));
        REPORTS.put("suppliers", new Report("SUPPLIER_MANAGE", false, "SELECT s.name,count(po.id) AS orders,coalesce(sum(po.received_qty*po.unit_cost),0) AS received_value,coalesce(sum(po.received_qty*po.unit_cost-po.paid_amount),0) AS outstanding FROM suppliers s LEFT JOIN purchase_orders po ON po.supplier_id=s.id GROUP BY s.id,s.name ORDER BY s.name"));
        REPORTS.put("customers", new Report("USER_MANAGE", false, "SELECT u.full_name,u.email,count(o.id) AS orders,coalesce(sum(o.total) FILTER (WHERE o.payment_status='PAID'),0) AS paid_total FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id AND r.code='CUSTOMER' LEFT JOIN orders o ON o.customer_id=u.id GROUP BY u.id ORDER BY paid_total DESC LIMIT 1000"));
        REPORTS.put("deliveries", new Report("DELIVERY_ASSIGN", true, "SELECT u.full_name AS agent,d.status,count(*) AS jobs,round(avg(extract(epoch FROM d.delivered_at-d.assigned_at)/60)) AS avg_minutes FROM deliveries d LEFT JOIN users u ON u.id=d.agent_id WHERE (d.created_at" + DAY + " GROUP BY 1,2 ORDER BY 1,2"));
        REPORTS.put("marketing", new Report("ADVERTISEMENT_MANAGE", false, "SELECT c.name,c.status,c.budget,c.spend,count(e.*) FILTER (WHERE e.type='IMPRESSION') AS impressions,count(e.*) FILTER (WHERE e.type='CLICK') AS clicks,round(100.0*count(e.*) FILTER (WHERE e.type='CLICK')/nullif(count(e.*) FILTER (WHERE e.type='IMPRESSION'),0),2) AS ctr_percent FROM advertising_campaigns c LEFT JOIN advertisement_events e ON e.campaign_id=c.id GROUP BY c.id ORDER BY c.id"));
        REPORTS.put("services", new Report("SERVICE_REQUEST_HANDLE", true, "SELECT d.name,s.status,count(*) AS requests,sum(s.charge) FILTER (WHERE s.paid) AS paid_charges FROM service_requests s JOIN digital_services d ON d.id=s.service_id WHERE (s.created_at" + DAY + " GROUP BY 1,2 ORDER BY 1,2"));
        REPORTS.put("staff", new Report("USER_MANAGE", true, "SELECT u.full_name,a.action,count(*) AS times FROM audit_logs a JOIN users u ON u.id=a.actor_id WHERE (a.created_at" + DAY + " GROUP BY 1,2 ORDER BY 1,2"));
    }

    private final Db db;
    private final Clock clock;

    public ReportController(Db db, Clock clock) {
        this.db = db;
        this.clock = clock;
    }

    @GetMapping("/dashboard")
    public ApiResponse<Map<String, Object>> dashboard(@AuthenticationPrincipal AuthUser user) {
        if (user.permissions().isEmpty()) throw ApiException.forbidden();
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, Object> counts = new LinkedHashMap<>();
        if (user.can("ORDER_MANAGE")) {
            counts.put("orders", count("SELECT count(*) FROM orders"));
            counts.put("pendingOrders", count("SELECT count(*) FROM orders WHERE status='PENDING'"));
        }
        if (user.can("USER_MANAGE")) counts.put("customers", count("SELECT count(*) FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE r.code='CUSTOMER'"));
        if (user.can("PRODUCT_READ")) {
            counts.put("products", count("SELECT count(*) FROM products WHERE active"));
            counts.put("lowStock", count("SELECT count(*) FROM products p WHERE active AND (SELECT coalesce(sum(on_hand-reserved),0) FROM inventory_balances b WHERE b.product_id=p.id)<=p.min_stock"));
        }
        if (user.can("DELIVERY_ASSIGN")) counts.put("activeDeliveries", count("SELECT count(*) FROM deliveries WHERE status NOT IN('DELIVERED','CANCELLED')"));
        if (user.can("SERVICE_REQUEST_HANDLE")) counts.put("pendingServiceRequests", count("SELECT count(*) FROM service_requests WHERE status NOT IN('COMPLETED','REJECTED','CANCELLED')"));
        if (user.can("SUPPORT_HANDLE")) counts.put("openTickets", count("SELECT count(*) FROM support_tickets WHERE status IN('OPEN','IN_PROGRESS')"));
        out.put("counts", counts);
        LocalDate today = LocalDate.now(clock);
        if (user.can("FINANCE_READ")) {
            out.put("month", db.list(REPORTS.get("finance").sql(), today.withDayOfMonth(1).toString(), today.toString()));
            out.put("inventoryValue", db.value(java.math.BigDecimal.class, "SELECT coalesce(sum(on_hand*avg_cost),0) FROM inventory_balances"));
            out.put("trend", db.list(REPORTS.get("sales").sql(), today.minusDays(29).toString(), today.toString()));
        }
        if (user.isSuperAdmin()) {
            Map<String, Object> cards = new LinkedHashMap<>();
            cards.put("todaySales", db.value(java.math.BigDecimal.class, "SELECT coalesce(sum(o.total),0) FROM orders o JOIN invoices i ON i.order_id=o.id "
                    + "WHERE o.status<>'CANCELLED' AND (i.issued_at AT TIME ZONE 'Africa/Kigali')::date=?::date", today.toString()));
            cards.put("todayOrders", count("SELECT count(*) FROM orders WHERE (created_at AT TIME ZONE 'Africa/Kigali')::date=?::date", today.toString()));
            cards.put("serviceRequests", count("SELECT count(*) FROM service_requests WHERE status NOT IN('COMPLETED','REJECTED','CANCELLED')"));
            cards.put("lowStock", count("SELECT count(*) FROM products p WHERE p.active AND (SELECT coalesce(sum(on_hand-reserved),0) FROM inventory_balances b WHERE b.product_id=p.id)<=p.min_stock"));
            cards.put("newCustomers", count("SELECT count(*) FROM user_roles ur JOIN roles r ON r.id=ur.role_id JOIN users u ON u.id=ur.user_id "
                    + "WHERE r.code='CUSTOMER' AND (u.created_at AT TIME ZONE 'Africa/Kigali')::date=?::date", today.toString()));
            cards.put("openTickets", count("SELECT count(*) FROM support_tickets WHERE status IN('OPEN','IN_PROGRESS')"));
            out.put("cards", cards);
            out.put("ordersByStatus", db.list("SELECT status,count(*) AS count FROM orders GROUP BY status ORDER BY count DESC, status"));
            out.put("topProducts", db.list("SELECT p.name,sum(i.quantity-i.returned_qty) AS units,sum(i.unit_price*i.quantity-i.discount) AS revenue "
                    + "FROM order_items i JOIN orders o ON o.id=i.order_id JOIN products p ON p.id=i.product_id WHERE o.status<>'CANCELLED' "
                    + "AND o.created_at>=now()-interval '30 days' GROUP BY p.id,p.name ORDER BY revenue DESC LIMIT 5"));
            out.put("topServices", db.list("SELECT d.name,count(*) AS requests,coalesce(sum(s.charge),0) AS charges FROM service_requests s "
                    + "JOIN digital_services d ON d.id=s.service_id GROUP BY d.id,d.name ORDER BY requests DESC, d.name LIMIT 5"));
            out.put("recentActivity", db.list("SELECT a.created_at,u.email AS actor,a.action,a.entity,a.entity_id FROM audit_logs a "
                    + "LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 12"));
        }
        return ApiResponse.ok(out);
    }

    @GetMapping("/reports")
    public ApiResponse<List<String>> available(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(REPORTS.entrySet().stream().filter(e -> user.can(e.getValue().permission())).map(Map.Entry::getKey).toList());
    }

    @GetMapping("/reports/{name}")
    public Object report(@PathVariable String name, @RequestParam(required = false) String from, @RequestParam(required = false) String to,
                         @RequestParam(defaultValue = "json") String format, @AuthenticationPrincipal AuthUser user) throws IOException {
        Report r = REPORTS.get(name);
        if (r == null) throw ApiException.notFound();
        if (!user.can(r.permission())) throw ApiException.forbidden();
        LocalDate today = LocalDate.now(clock);
        Object[] args = r.range() ? new Object[]{from == null ? today.withDayOfMonth(1).toString() : from, to == null ? today.toString() : to} : new Object[0];
        List<Map<String, Object>> rows = db.list(r.sql(), args);
        if (format.equals("json")) return ApiResponse.ok(rows);
        if (!user.can("REPORT_EXPORT")) throw ApiException.forbidden();
        List<String> head = rows.isEmpty() ? List.of("No data") : new ArrayList<>(rows.get(0).keySet());
        return switch (format) {
            case "csv" -> file(csv(head, rows), "text/csv", name + ".csv");
            case "xlsx" -> file(xlsx(head, rows), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", name + ".xlsx");
            case "pdf" -> file(pdf(name, head, rows), "application/pdf", name + ".pdf");
            default -> throw ApiException.bad("Unknown format");
        };
    }

    private long count(String sql, Object... args) {
        Long v = db.value(Long.class, sql, args);
        return v == null ? 0 : v;
    }

    private static ResponseEntity<byte[]> file(byte[] body, String type, String name) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(type))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + name).body(body);
    }

    private static byte[] csv(List<String> head, List<Map<String, Object>> rows) {
        StringBuilder b = new StringBuilder(String.join(",", head)).append('\n');
        for (Map<String, Object> row : rows) {
            b.append(String.join(",", head.stream().map(h -> cell(row.get(h))).toList())).append('\n');
        }
        return b.toString().getBytes(StandardCharsets.UTF_8);
    }

    /** Quotes every value and neutralises spreadsheet formula injection in text. */
    static String cell(Object v) {
        if (v == null) return "";
        String s = v.toString();
        if (v instanceof String && !s.isEmpty() && "=+-@".indexOf(s.charAt(0)) >= 0) s = "'" + s;
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }

    private static byte[] xlsx(List<String> head, List<Map<String, Object>> rows) throws IOException {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Report");
            Row h = sheet.createRow(0);
            for (int i = 0; i < head.size(); i++) h.createCell(i).setCellValue(head.get(i));
            for (int n = 0; n < rows.size(); n++) {
                Row row = sheet.createRow(n + 1);
                for (int i = 0; i < head.size(); i++) {
                    Object v = rows.get(n).get(head.get(i));
                    if (v instanceof Number num) row.createCell(i).setCellValue(num.doubleValue());
                    else row.createCell(i).setCellValue(v == null ? "" : v.toString());
                }
            }
            wb.write(out);
            return out.toByteArray();
        }
    }

    private static byte[] pdf(String title, List<String> head, List<Map<String, Object>> rows) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4.rotate());
        try {
            PdfWriter.getInstance(doc, out);
        } catch (DocumentException e) {
            throw new IllegalStateException(e);
        }
        doc.open();
        doc.add(new Paragraph("BARAKA RWANDA - " + title + " report"));
        doc.add(new Paragraph(" "));
        PdfPTable t = new PdfPTable(head.size());
        t.setWidthPercentage(100);
        head.forEach(t::addCell);
        rows.forEach(row -> head.forEach(h -> t.addCell(row.get(h) == null ? "" : row.get(h).toString())));
        doc.add(t);
        doc.close();
        return out.toByteArray();
    }
}
