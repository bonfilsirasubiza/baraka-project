package rw.baraka.services;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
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
import rw.baraka.common.Audit;
import rw.baraka.common.Db;
import rw.baraka.common.FileStore;

@RestController
@RequestMapping("/api/v1/service-requests")
public class ServiceRequestController {
    private static final Map<String, List<String>> NEXT = Map.of(
            "SUBMITTED", List.of("UNDER_REVIEW", "COMPLETED", "REJECTED", "CANCELLED"),
            "UNDER_REVIEW", List.of("AWAITING_CUSTOMER", "PROCESSING", "COMPLETED", "REJECTED", "CANCELLED"),
            "AWAITING_CUSTOMER", List.of("UNDER_REVIEW", "PROCESSING", "COMPLETED", "CANCELLED"),
            "PROCESSING", List.of("AWAITING_CUSTOMER", "COMPLETED", "REJECTED"));

    public record NewRequest(long serviceId, @NotBlank @Size(max = 4000) String details) {
    }

    public record Message(@NotBlank @Size(max = 4000) String body) {
    }

    public record Manage(String status, Long assignedTo, @PositiveOrZero BigDecimal charge, Boolean paid) {
    }

    private final Db db;
    private final Audit audit;
    private final FileStore files;

    public ServiceRequestController(Db db, Audit audit, FileStore files) {
        this.db = db;
        this.audit = audit;
        this.files = files;
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> create(@Valid @RequestBody NewRequest r, @AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(db.one("INSERT INTO service_requests(service_id,customer_id,details,charge) SELECT id,?,?,price "
                + "FROM digital_services WHERE id=? AND active RETURNING id,reference", user.id(), r.details(), r.serviceId()));
    }

    /** Customers see their own; staff see unassigned work and their own assignments. */
    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@AuthenticationPrincipal AuthUser user) {
        String sql = "SELECT s.id,s.reference,d.name AS service,s.status,s.charge,s.paid,s.assigned_to,s.created_at,"
                + "u.full_name AS customer,au.full_name AS assigned_name FROM service_requests s "
                + "JOIN digital_services d ON d.id=s.service_id JOIN users u ON u.id=s.customer_id LEFT JOIN users au ON au.id=s.assigned_to ";
        if (user.can("SERVICE_REQUEST_HANDLE")) {
            return ApiResponse.ok(db.list(sql + "WHERE ? OR s.assigned_to IS NULL OR s.assigned_to=? OR s.customer_id=? ORDER BY s.id DESC LIMIT 200",
                    user.can("USER_MANAGE"), user.id(), user.id()));
        }
        return ApiResponse.ok(db.list(sql + "WHERE s.customer_id=? ORDER BY s.id DESC LIMIT 200", user.id()));
    }

    /** Staff who can be assigned to a service request. */
    @GetMapping("/assignable-staff")
    @PreAuthorize("hasAuthority('SERVICE_REQUEST_HANDLE')")
    public ApiResponse<List<Map<String, Object>>> assignableStaff() {
        return ApiResponse.ok(db.list("SELECT DISTINCT u.id,u.full_name,u.email FROM users u "
                + "JOIN user_roles ur ON ur.user_id=u.id JOIN role_permissions rp ON rp.role_id=ur.role_id "
                + "WHERE rp.permission='SERVICE_REQUEST_HANDLE' AND u.status='ACTIVE' ORDER BY u.full_name"));
    }

    @GetMapping("/{id}")
    public ApiResponse<Map<String, Object>> get(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        Map<String, Object> r = access(id, user);
        r.put("messages", db.list("SELECT m.body,m.created_at,split_part(u.full_name,' ',1) AS author FROM service_messages m "
                + "JOIN users u ON u.id=m.author_id WHERE m.request_id=? ORDER BY m.id", id));
        r.put("documents", db.list("SELECT id,original_name,size_bytes,created_at FROM service_documents WHERE request_id=? ORDER BY id", id));
        return ApiResponse.ok(r);
    }

    @PostMapping("/{id}/messages")
    @Transactional
    public ApiResponse<Void> message(@PathVariable long id, @Valid @RequestBody Message m, @AuthenticationPrincipal AuthUser user) {
        Map<String, Object> r = access(id, user);
        db.update("INSERT INTO service_messages(request_id,author_id,body) VALUES(?,?,?)", id, user.id(), m.body());
        long customer = ((Number) r.get("customerId")).longValue();
        Object other = customer == user.id() ? r.get("assignedTo") : r.get("customerId");
        db.call("SELECT notify_user(?, ?, 'You have a new message')", other, "Service request " + r.get("reference"));
        return ApiResponse.done("Sent");
    }

    @PostMapping("/{id}/documents")
    public ApiResponse<Void> upload(@PathVariable long id, @RequestParam("file") MultipartFile file, @AuthenticationPrincipal AuthUser user) {
        access(id, user);
        FileStore.Stored s = files.save("documents", file, true);
        String original = String.valueOf(file.getOriginalFilename()).replaceAll("[^\\p{L}\\p{N}._ -]", "_");
        db.update("INSERT INTO service_documents(request_id,stored_name,original_name,content_type,size_bytes,uploaded_by) VALUES(?,?,?,?,?,?)",
                id, s.name(), original, s.contentType(), s.size(), user.id());
        audit.log(user.id(), "DOCUMENT_UPLOAD", "service_request", id, null, original);
        return ApiResponse.done("Uploaded");
    }

    @GetMapping("/{id}/documents/{documentId}")
    public ResponseEntity<byte[]> download(@PathVariable long id, @PathVariable long documentId, @AuthenticationPrincipal AuthUser user) {
        access(id, user);
        Map<String, Object> d = db.one("SELECT stored_name,original_name,content_type FROM service_documents WHERE id=? AND request_id=?", documentId, id);
        audit.log(user.id(), "DOCUMENT_ACCESS", "service_document", documentId, null, null);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType((String) d.get("contentType")))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename((String) d.get("originalName")).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(files.read("documents", (String) d.get("storedName")));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('SERVICE_REQUEST_HANDLE')")
    @Transactional
    public ApiResponse<Void> manage(@PathVariable long id, @Valid @RequestBody Manage m, @AuthenticationPrincipal AuthUser user) {
        Map<String, Object> r = access(id, user);
        String from = (String) r.get("status");
        if (m.status() != null && !m.status().equals(from)) {
            if (!NEXT.getOrDefault(from, List.of()).contains(m.status())) throw ApiException.bad("Cannot move from " + from + " to " + m.status());
            db.update("UPDATE service_requests SET status=?, updated_at=now() WHERE id=?", m.status(), id);
            db.call("SELECT notify_user(?, ?, ?)", r.get("customerId"), "Service request " + r.get("reference"), "Status: " + m.status().replace('_', ' '));
        }
        if (m.assignedTo() != null) {
            Long ok = db.value(Long.class, "SELECT count(*) FROM users u JOIN user_roles ur ON ur.user_id=u.id "
                    + "JOIN role_permissions rp ON rp.role_id=ur.role_id AND rp.permission='SERVICE_REQUEST_HANDLE' "
                    + "WHERE u.id=? AND u.status='ACTIVE'", m.assignedTo());
            if (ok == null || ok == 0) throw ApiException.bad("That user cannot be assigned service requests");
            db.update("UPDATE service_requests SET assigned_to=? WHERE id=?", m.assignedTo(), id);
        }
        if (m.charge() != null) db.update("UPDATE service_requests SET charge=? WHERE id=?", m.charge(), id);
        if (m.paid() != null) {
            if (!user.can("PAYMENT_RECORD") && !user.can("USER_MANAGE")) throw ApiException.forbidden();
            db.update("UPDATE service_requests SET paid=? WHERE id=?", m.paid(), id);
        }
        audit.log(user.id(), "SERVICE_REQUEST_UPDATE", "service_request", id, Map.of("status", from), m);
        return ApiResponse.done("Updated");
    }

    private Map<String, Object> access(long id, AuthUser user) {
        Map<String, Object> r = db.one("SELECT s.id,s.reference,s.customer_id,s.assigned_to,s.status,s.details,s.charge,s.paid,d.name AS service "
                + "FROM service_requests s JOIN digital_services d ON d.id=s.service_id WHERE s.id=?", id);
        boolean owner = ((Number) r.get("customerId")).longValue() == user.id();
        Number assigned = (Number) r.get("assignedTo");
        boolean staff = user.can("SERVICE_REQUEST_HANDLE") && (user.can("USER_MANAGE") || assigned == null || assigned.longValue() == user.id());
        if (!owner && !staff) throw ApiException.notFound();
        return r;
    }
}
