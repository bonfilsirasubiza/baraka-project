package rw.baraka.services;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.auth.AuthUser;
import rw.baraka.common.ApiException;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Audit;
import rw.baraka.common.Db;

@RestController
@RequestMapping("/api/v1")
public class SupportController {
    public record NewTicket(@NotBlank @Size(max = 150) String subject, @NotBlank @Size(max = 4000) String body) {
    }

    public record Reply(@NotBlank @Size(max = 4000) String body) {
    }

    public record Manage(String status, String priority, Long assignedTo) {
    }

    public record Lookup(@NotBlank String code, @NotBlank String phone) {
    }

    private static final Set<String> STATUSES = Set.of("OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED");
    private static final Set<String> PRIORITIES = Set.of("LOW", "NORMAL", "HIGH", "URGENT");

    private final Db db;
    private final Audit audit;

    public SupportController(Db db, Audit audit) {
        this.db = db;
        this.audit = audit;
    }

    @GetMapping("/tickets")
    public ApiResponse<List<Map<String, Object>>> tickets(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(db.list("SELECT t.id,t.subject,t.status,t.priority,t.assigned_to,t.sla_due_at,t.created_at,u.full_name AS customer,u.email AS customer_email "
                + "FROM support_tickets t JOIN users u ON u.id=t.customer_id WHERE ? OR t.customer_id=? ORDER BY t.id DESC LIMIT 200",
                user.can("SUPPORT_HANDLE"), user.id()));
    }

    @PostMapping("/tickets")
    @Transactional
    public ApiResponse<Void> open(@Valid @RequestBody NewTicket t, @AuthenticationPrincipal AuthUser user) {
        Long id = db.value(Long.class, "INSERT INTO support_tickets(customer_id,subject,sla_due_at) VALUES(?,?,now()+interval '24 hours') RETURNING id", user.id(), t.subject());
        db.update("INSERT INTO ticket_messages(ticket_id,author_id,body) VALUES(?,?,?)", id, user.id(), t.body());
        return ApiResponse.done("Ticket opened");
    }

    @GetMapping("/tickets/{id}")
    public ApiResponse<Map<String, Object>> ticket(@PathVariable long id, @AuthenticationPrincipal AuthUser user) {
        Map<String, Object> t = access(id, user);
        t.put("messages", db.list("SELECT m.body,m.created_at,split_part(u.full_name,' ',1) AS author FROM ticket_messages m JOIN users u ON u.id=m.author_id WHERE m.ticket_id=? ORDER BY m.id", id));
        return ApiResponse.ok(t);
    }

    @PostMapping("/tickets/{id}/messages")
    @Transactional
    public ApiResponse<Void> reply(@PathVariable long id, @Valid @RequestBody Reply r, @AuthenticationPrincipal AuthUser user) {
        Map<String, Object> t = access(id, user);
        db.update("INSERT INTO ticket_messages(ticket_id,author_id,body) VALUES(?,?,?)", id, user.id(), r.body());
        if (((Number) t.get("customerId")).longValue() != user.id()) {
            db.call("SELECT notify_user(?, 'Support reply', ?)", t.get("customerId"), "We replied about: " + t.get("subject"));
        }
        if (user.can("SUPPORT_HANDLE")) audit.log(user.id(), "TICKET_REPLY", "support_ticket", id, null, null);
        return ApiResponse.done("Sent");
    }

    @PutMapping("/tickets/{id}")
    public ApiResponse<Void> manage(@PathVariable long id, @RequestBody Manage m, @AuthenticationPrincipal AuthUser user) {
        if (!user.can("SUPPORT_HANDLE")) throw ApiException.forbidden();
        if (m.status() != null && !STATUSES.contains(m.status())) throw ApiException.bad("Unknown ticket status");
        if (m.priority() != null && !PRIORITIES.contains(m.priority())) throw ApiException.bad("Unknown ticket priority");
        if (m.assignedTo() != null) {
            Long ok = db.value(Long.class, "SELECT count(*) FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id "
                    + "JOIN role_permissions rp ON rp.role_id=r.id AND rp.permission='SUPPORT_HANDLE' WHERE u.id=? AND u.status='ACTIVE'", m.assignedTo());
            if (ok == null || ok == 0) throw ApiException.bad("That user cannot handle support tickets");
        }
        Map<String, Object> before = db.one("SELECT status,priority,assigned_to FROM support_tickets WHERE id=?", id);
        if (db.update("UPDATE support_tickets SET status=coalesce(?,status), priority=coalesce(?,priority), assigned_to=coalesce(?,assigned_to) WHERE id=?",
                m.status(), m.priority(), m.assignedTo(), id) == 0) throw ApiException.notFound();
        audit.log(user.id(), "TICKET_UPDATE", "support_ticket", id, before, m);
        return ApiResponse.done("Updated");
    }

    /** Public progress check: reference or serial number plus the phone on record. */
    @PostMapping("/public/repair-status")
    public ApiResponse<Map<String, Object>> repair(@Valid @RequestBody Lookup l) {
        return ApiResponse.ok(db.one("SELECT reference,device,status,cost FROM repair_jobs WHERE reference=upper(?::text) AND customer_phone=?", l.code(), l.phone()));
    }

    @PostMapping("/public/warranty-status")
    public ApiResponse<Map<String, Object>> warranty(@Valid @RequestBody Lookup l) {
        return ApiResponse.ok(db.one("SELECT p.name,w.starts_on,w.ends_on,w.ends_on>=current_date AS active FROM warranties w JOIN products p ON p.id=w.product_id "
                + "WHERE w.serial_number=? AND w.customer_phone=?", l.code(), l.phone()));
    }

    private Map<String, Object> access(long id, AuthUser user) {
        Map<String, Object> t = db.one("SELECT id,customer_id,subject,status,priority FROM support_tickets WHERE id=?", id);
        if (((Number) t.get("customerId")).longValue() != user.id() && !user.can("SUPPORT_HANDLE")) throw ApiException.notFound();
        return t;
    }
}
