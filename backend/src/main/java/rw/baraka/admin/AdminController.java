package rw.baraka.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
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

/** Users, roles, expense approval, settings and audit log. */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    public record NewUser(@NotBlank @Email String email, @NotBlank @Size(min = 10, max = 72) String password,
                          @NotBlank String fullName, String phone, List<String> roles, String confirmPassword) {
    }

    public record Status(@NotBlank String status) {
    }

    public record Roles(List<String> roles, @NotBlank String confirmPassword) {
    }

    public record Permissions(List<String> permissions, @NotBlank String confirmPassword) {
    }

    public record NewRole(@NotBlank String code, @NotBlank String name) {
    }

    public record Decision(boolean approve) {
    }

    public record UpdateUser(@NotBlank @Size(max = 100) String fullName, @NotBlank @Email String email, String phone) {
    }

    public record PasswordReset(@NotBlank @Size(min = 10, max = 72) String password) {
    }

    private final Db db;
    private final Audit audit;
    private final PasswordEncoder encoder;

    public AdminController(Db db, Audit audit, PasswordEncoder encoder) {
        this.db = db;
        this.audit = audit;
        this.encoder = encoder;
    }

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    public ApiResponse<Map<String, Object>> users(@RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "") String role, @RequestParam(defaultValue = "0") int page) {
        String like = "%" + q.trim() + "%";
        List<Object> args = new ArrayList<>(List.of(like, like, like));
        String from = "FROM users u WHERE (u.email ILIKE ? OR u.full_name ILIKE ? OR coalesce(u.phone,'') ILIKE ?)";
        if (!role.isBlank()) {
            from += " AND EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.code=?)";
            args.add(role);
        }
        return ApiResponse.ok(db.page("SELECT u.id,u.email,u.full_name,u.phone,u.status,u.created_at,(SELECT string_agg(r.code, ',') FROM user_roles ur "
                + "JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id) AS roles", from, "u.id DESC", page, 20, args));
    }

    @PutMapping("/users/{id}")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Transactional
    public ApiResponse<Void> updateUser(@PathVariable long id, @Valid @RequestBody UpdateUser r, @AuthenticationPrincipal AuthUser actor) {
        protect(id, actor);
        if (r.phone() != null && !r.phone().isBlank() && !r.phone().trim().matches("^\\+2507[0-9]{8}$")) {
            throw ApiException.bad("Phone must use the format +2507XXXXXXXX");
        }
        Map<String, Object> before = db.one("SELECT id,email,full_name,phone FROM users WHERE id=?", id);
        db.update("UPDATE users SET full_name=?,email=lower(?),phone=?,updated_at=now() WHERE id=?", r.fullName().trim(), r.email().trim(),
                r.phone() == null || r.phone().isBlank() ? null : r.phone().trim(), id);
        audit.log(actor.id(), "UPDATE", "user", id, before, r);
        return ApiResponse.done("User updated");
    }

    @PostMapping("/users/{id}/reset-password")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Transactional
    public ApiResponse<Void> resetPassword(@PathVariable long id, @Valid @RequestBody PasswordReset r, @AuthenticationPrincipal AuthUser actor) {
        protect(id, actor);
        int n = db.update("UPDATE users SET password_hash=?, token_version=token_version+1, failed_logins=0, locked_until=NULL, updated_at=now() WHERE id=?",
                encoder.encode(r.password()), id);
        if (n == 0) throw ApiException.notFound();
        db.update("DELETE FROM refresh_tokens WHERE user_id=?", id);
        Map<String, Object> before = db.one("SELECT email FROM users WHERE id=?", id);
        audit.log(actor.id(), "PASSWORD_RESET_BY_ADMIN", "user", id, before, null);
        return ApiResponse.done("Password reset. The user must sign in with the new password");
    }

    @PostMapping("/users")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Transactional
    public ApiResponse<Void> createUser(@Valid @RequestBody NewUser r, @AuthenticationPrincipal AuthUser actor) {
        Long id = db.value(Long.class, "INSERT INTO users(email,password_hash,full_name,phone,email_verified) VALUES(?,?,?,?,true) RETURNING id",
                r.email().trim().toLowerCase(), encoder.encode(r.password()), r.fullName(),
                r.phone() == null || r.phone().isBlank() ? null : r.phone());
        List<String> roles = r.roles() == null || r.roles().isEmpty() ? List.of("CUSTOMER") : r.roles();
        if (!roles.equals(List.of("CUSTOMER"))) {
            if (!actor.can("ROLE_MANAGE")) throw ApiException.forbidden();
            reauthenticate(actor, r.confirmPassword());
        }
        assign(id, roles, actor);
        audit.log(actor.id(), "CREATE", "user", id, null, Map.of("email", r.email(), "roles", roles));
        return ApiResponse.done("User created");
    }

    @PutMapping("/users/{id}/status")
    @PreAuthorize("hasAuthority('USER_MANAGE')")
    @Transactional
    public ApiResponse<Void> status(@PathVariable long id, @Valid @RequestBody Status s, @AuthenticationPrincipal AuthUser actor) {
        if (id == actor.id()) throw ApiException.bad("You cannot change your own status");
        protect(id, actor);
        Map<String, Object> before = db.one("SELECT status FROM users WHERE id=?", id);
        db.update("UPDATE users SET status=?, token_version=token_version+1, updated_at=now() WHERE id=?", s.status(), id);
        db.update("DELETE FROM refresh_tokens WHERE user_id=?", id);
        audit.log(actor.id(), "STATUS_CHANGE", "user", id, before, s);
        return ApiResponse.done("Status updated");
    }

    @PutMapping("/users/{id}/roles")
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    @Transactional
    public ApiResponse<Void> roles(@PathVariable long id, @Valid @RequestBody Roles r, @AuthenticationPrincipal AuthUser actor) {
        if (id == actor.id()) throw ApiException.bad("You cannot change your own roles");
        reauthenticate(actor, r.confirmPassword());
        protect(id, actor);
        List<Object> before = db.list("SELECT r.code FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=?", id)
                .stream().map(m -> m.get("code")).toList();
        db.update("DELETE FROM user_roles WHERE user_id=?", id);
        assign(id, r.roles(), actor);
        audit.log(actor.id(), "ROLE_CHANGE", "user", id, before, r.roles());
        return ApiResponse.done("Roles updated");
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAnyAuthority('ROLE_MANAGE','USER_MANAGE')")
    public ApiResponse<Map<String, Object>> roleList() {
        return ApiResponse.ok(Map.of(
                "roles", db.list("SELECT r.id,r.code,r.name,r.system,coalesce(string_agg(rp.permission, ','),'') AS permissions FROM roles r "
                        + "LEFT JOIN role_permissions rp ON rp.role_id=r.id GROUP BY r.id ORDER BY r.id"),
                "permissions", db.list("SELECT code,description FROM permissions ORDER BY code")));
    }

    @PostMapping("/roles")
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    public ApiResponse<Void> newRole(@Valid @RequestBody NewRole r, @AuthenticationPrincipal AuthUser actor) {
        db.update("INSERT INTO roles(code,name) VALUES(upper(?::text),?)", r.code(), r.name());
        audit.log(actor.id(), "CREATE", "role", r.code(), null, r);
        return ApiResponse.done("Role created");
    }

    @DeleteMapping("/roles/{id}")
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    @Transactional
    public ApiResponse<Void> deleteRole(@PathVariable long id, @AuthenticationPrincipal AuthUser actor) {
        Map<String, Object> role = db.one("SELECT code,system FROM roles WHERE id=?", id);
        if (Boolean.TRUE.equals(role.get("system"))) throw ApiException.bad("System roles cannot be deleted");
        Long used = db.value(Long.class, "SELECT count(*) FROM user_roles WHERE role_id=?", id);
        if (used != null && used > 0) throw ApiException.bad("This role is assigned to users. Remove it from them first");
        db.update("DELETE FROM roles WHERE id=?", id);
        audit.log(actor.id(), "DELETE", "role", id, role, null);
        return ApiResponse.done("Role deleted");
    }

    @PutMapping("/roles/{id}/permissions")
    @PreAuthorize("hasAuthority('ROLE_MANAGE')")
    @Transactional
    public ApiResponse<Void> permissions(@PathVariable long id, @Valid @RequestBody Permissions p, @AuthenticationPrincipal AuthUser actor) {
        reauthenticate(actor, p.confirmPassword());
        Map<String, Object> role = db.one("SELECT code FROM roles WHERE id=?", id);
        if ("SUPER_ADMIN".equals(role.get("code"))) throw ApiException.bad("The Super Admin role cannot be edited");
        if (actor.roles().contains((String) role.get("code"))) throw ApiException.bad("You cannot edit your own role");
        if (!p.permissions().stream().allMatch(actor::can)) throw ApiException.forbidden();
        db.update("DELETE FROM role_permissions WHERE role_id=?", id);
        p.permissions().forEach(x -> db.update("INSERT INTO role_permissions VALUES(?,?)", id, x));
        audit.log(actor.id(), "PERMISSION_CHANGE", "role", id, null, p.permissions());
        return ApiResponse.done("Permissions updated");
    }

    @PostMapping("/expenses/{id}/decision")
    @PreAuthorize("hasAuthority('EXPENSE_APPROVE')")
    @Transactional
    public ApiResponse<Void> expense(@PathVariable long id, @RequestBody Decision d, @AuthenticationPrincipal AuthUser actor) {
        int n = db.update("UPDATE expenses SET status=?, approved_by=? WHERE id=? AND status='PENDING' AND (created_by IS DISTINCT FROM ? OR ?)",
                d.approve() ? "APPROVED" : "REJECTED", actor.id(), id, actor.id(), actor.isSuperAdmin());
        if (n == 0) throw ApiException.bad("Already decided, or you created this expense");
        audit.log(actor.id(), d.approve() ? "EXPENSE_APPROVED" : "EXPENSE_REJECTED", "expense", id, null, null);
        return ApiResponse.done("Saved");
    }

    @GetMapping("/settings")
    @PreAuthorize("hasAuthority('SYSTEM_SETTINGS_MANAGE')")
    public ApiResponse<List<Map<String, Object>>> settings() {
        return ApiResponse.ok(db.list("SELECT key,value,description FROM system_settings ORDER BY key"));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasAuthority('SYSTEM_SETTINGS_MANAGE')")
    @Transactional
    public ApiResponse<Void> saveSettings(@RequestBody Map<String, String> values, @AuthenticationPrincipal AuthUser actor) {
        if (values == null) throw ApiException.bad("Nothing to save");
        for (Map.Entry<String, String> entry : values.entrySet()) {
            String k = entry.getKey();
            String v = entry.getValue() == null ? "" : entry.getValue().trim();
            Long exists = db.value(Long.class, "SELECT count(*) FROM system_settings WHERE key=?", k);
            if (exists == null || exists == 0) throw ApiException.bad("Unknown setting: " + k);
            if (v.length() > 500) throw ApiException.bad(k + " is too long");
            if ((k.equals("vat_rate") || k.equals("reservation_minutes")) && !v.matches("[0-9]{1,4}")) {
                throw ApiException.bad(k + " must be a whole number");
            }
            if ((k.equals("business_phone") || k.equals("whatsapp_number")) && !v.isEmpty() && !v.matches("^\\+2507[0-9]{8}$")) {
                throw ApiException.bad((k.equals("business_phone") ? "Business phone" : "WhatsApp number") + " must use the format +2507XXXXXXXX");
            }
            if (k.equals("business_email") && !v.isEmpty() && !v.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
                throw ApiException.bad("Enter a valid business email, for example info@baraka.rw");
            }
            if (k.startsWith("social_") && !v.isEmpty() && !v.matches("^https?://[^\\s]+$")) {
                throw ApiException.bad(k + " must start with http:// or https://");
            }
            Map<String, Object> before = db.one("SELECT value FROM system_settings WHERE key=?", k);
            db.update("UPDATE system_settings SET value=? WHERE key=?", v, k);
            audit.log(actor.id(), "SETTING_CHANGE", "setting", k, before, v);
        }
        return ApiResponse.done("Settings saved");
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAuthority('ROLE_MANAGE') and hasAuthority('AUDIT_LOG_READ')")
    public ApiResponse<Map<String, Object>> auditLogs(@RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "") String action, @RequestParam(defaultValue = "") String entity,
            @RequestParam(required = false) String from, @RequestParam(required = false) String to,
            @RequestParam(defaultValue = "0") int page) {
        StringBuilder where = new StringBuilder("FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (!q.isBlank()) {
            where.append(" AND (coalesce(u.email,'') ILIKE ? OR coalesce(u.full_name,'') ILIKE ? OR a.action ILIKE ? OR a.entity ILIKE ? "
                    + "OR coalesce(a.after_value,'') ILIKE ? OR coalesce(a.before_value,'') ILIKE ? OR coalesce(a.entity_id,'') ILIKE ?)");
            String like = "%" + q.trim() + "%";
            for (int i = 0; i < 7; i++) args.add(like);
        }
        if (!action.isBlank()) {
            where.append(" AND a.action ILIKE ?");
            args.add("%" + action.trim() + "%");
        }
        if (!entity.isBlank()) {
            where.append(" AND a.entity ILIKE ?");
            args.add("%" + entity.trim() + "%");
        }
        if (from != null && !from.isBlank()) {
            where.append(" AND (a.created_at AT TIME ZONE 'Africa/Kigali')::date >= ?::date");
            args.add(from);
        }
        if (to != null && !to.isBlank()) {
            where.append(" AND (a.created_at AT TIME ZONE 'Africa/Kigali')::date <= ?::date");
            args.add(to);
        }
        return ApiResponse.ok(db.page("SELECT a.id,a.created_at,u.email AS actor,a.action,a.entity,a.entity_id,a.before_value,a.after_value",
                where.toString(), "a.id DESC", page, 30, args));
    }

    private void reauthenticate(AuthUser actor, String password) {
        String hash = db.value(String.class, "SELECT password_hash FROM users WHERE id=?", actor.id());
        if (password == null || !encoder.matches(password, hash)) throw ApiException.bad("Your password is incorrect");
    }

    /** Only a Super Admin may touch a Super Admin account. */
    private void protect(long targetId, AuthUser actor) {
        Long n = db.value(Long.class, "SELECT count(*) FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.code='SUPER_ADMIN'", targetId);
        if (n != null && n > 0 && !actor.isSuperAdmin()) throw ApiException.forbidden();
    }

    private void assign(long userId, List<String> roles, AuthUser actor) {
        for (String code : roles) {
            if (code.equals("SUPER_ADMIN") && !actor.isSuperAdmin()) throw ApiException.forbidden();
            if (db.update("INSERT INTO user_roles SELECT ?, id FROM roles WHERE code=?", userId, code) == 0) {
                throw ApiException.bad("Unknown role " + code);
            }
        }
    }
}
