package rw.baraka.delivery;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.auth.AuthUser;
import rw.baraka.common.ApiException;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Audit;
import rw.baraka.common.Db;

@RestController
@RequestMapping("/api/v1")
public class DeliveryController {
    public record Assign(long agentId) {
    }

    public record Action(@NotBlank String action, String note, String otp) {
    }

    private final Db db;
    private final Audit audit;

    public DeliveryController(Db db, Audit audit) {
        this.db = db;
        this.audit = audit;
    }

    @GetMapping("/admin/deliveries")
    @PreAuthorize("hasAuthority('DELIVERY_ASSIGN')")
    public ApiResponse<Map<String, Object>> all() {
        return ApiResponse.ok(Map.of(
                "deliveries", db.list("SELECT d.id,o.id AS order_id,o.number,o.contact_name,o.address,z.name AS zone,d.status,o.status AS order_status,d.attempts,o.delivery_fee,u.full_name AS agent,d.proof_note,d.created_at "
                        + "FROM deliveries d JOIN orders o ON o.id=d.order_id JOIN delivery_zones z ON z.id=o.zone_id LEFT JOIN users u ON u.id=d.agent_id ORDER BY d.id DESC LIMIT 200"),
                "agents", db.list("SELECT u.id,u.full_name FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id "
                        + "WHERE r.code='DELIVERY_AGENT' AND u.status='ACTIVE' ORDER BY u.full_name")));
    }

    @PostMapping("/admin/deliveries/{id}/assign")
    @PreAuthorize("hasAuthority('DELIVERY_ASSIGN')")
    @Transactional
    public ApiResponse<Void> assign(@PathVariable long id, @RequestBody Assign a, @AuthenticationPrincipal AuthUser user) {
        Long agent = db.value(Long.class, "SELECT count(*) FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.code='DELIVERY_AGENT'", a.agentId());
        if (agent == null || agent == 0) throw ApiException.bad("That user is not a delivery agent");
        if (db.update("UPDATE deliveries SET agent_id=?, status='ASSIGNED', assigned_at=now() WHERE id=? AND status IN('PENDING','ASSIGNED','FAILED')", a.agentId(), id) == 0) {
            throw ApiException.bad("This delivery cannot be reassigned now");
        }
        db.update("INSERT INTO delivery_assignments(delivery_id,actor_id,action,note) VALUES(?,?,'ASSIGN',?)", id, user.id(), "agent " + a.agentId());
        db.call("SELECT notify_user(?, 'New delivery', 'A delivery has been assigned to you')", a.agentId());
        audit.log(user.id(), "DELIVERY_ASSIGN", "delivery", id, null, a);
        return ApiResponse.done("Assigned");
    }

    /** Agents see only their own jobs and only what is needed to deliver. Never the delivery code. */
    @GetMapping("/delivery/jobs")
    @PreAuthorize("hasAuthority('DELIVERY_EXECUTE')")
    public ApiResponse<List<Map<String, Object>>> jobs(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(db.list("SELECT d.id,o.number,d.status,d.attempts,"
                + "CASE WHEN d.status IN('DELIVERED','CANCELLED') THEN NULL ELSE o.contact_name END AS contact_name,"
                + "CASE WHEN d.status IN('DELIVERED','CANCELLED') THEN NULL ELSE o.contact_phone END AS contact_phone,"
                + "CASE WHEN d.status IN('DELIVERED','CANCELLED') THEN NULL ELSE o.address END AS address,"
                + "CASE WHEN o.payment_method='COD' AND o.payment_status<>'PAID' THEN o.total END AS cash_to_collect "
                + "FROM deliveries d JOIN orders o ON o.id=d.order_id WHERE d.agent_id=? ORDER BY d.id DESC LIMIT 100", user.id()));
    }

    @PostMapping("/delivery/jobs/{id}/action")
    @PreAuthorize("hasAuthority('DELIVERY_EXECUTE')")
    @Transactional
    public ApiResponse<Void> act(@PathVariable long id, @Valid @RequestBody Action a, @AuthenticationPrincipal AuthUser user) {
        String status = db.value(String.class, "SELECT delivery_action(?,?,?,?,?)", id, user.id(), a.action(), a.note(), a.otp());
        audit.log(user.id(), "DELIVERY_" + a.action(), "delivery", id, null, Map.of("status", status));
        return ApiResponse.done("Delivery is now " + status);
    }
}
