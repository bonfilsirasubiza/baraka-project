package rw.baraka.notify;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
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

/** Profile, notifications, and personal data access and deletion. */
@RestController
@RequestMapping("/api/v1/account")
public class AccountController {
    public record Profile(@NotBlank String fullName, @Pattern(regexp = "^\\+2507[0-9]{8}$") String phone, String district,
                          String address, boolean marketingConsent, boolean emailNotifications) {
    }

    public record Confirm(@NotBlank String password) {
    }

    private final Db db;
    private final Audit audit;
    private final PasswordEncoder encoder;

    public AccountController(Db db, Audit audit, PasswordEncoder encoder) {
        this.db = db;
        this.audit = audit;
        this.encoder = encoder;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> me(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(db.one("SELECT u.email,u.full_name,u.phone,u.marketing_consent,c.district,c.address,"
                + "coalesce(p.email_enabled,true) AS email_notifications FROM users u LEFT JOIN customer_profiles c ON c.user_id=u.id "
                + "LEFT JOIN notification_preferences p ON p.user_id=u.id WHERE u.id=?", user.id()));
    }

    @PutMapping
    @Transactional
    public ApiResponse<Void> update(@Valid @RequestBody Profile p, @AuthenticationPrincipal AuthUser user) {
        db.update("UPDATE users SET full_name=?, phone=?, marketing_consent=?, updated_at=now() WHERE id=?", p.fullName(), p.phone(), p.marketingConsent(), user.id());
        db.update("INSERT INTO customer_profiles(user_id,district,address) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET district=excluded.district, address=excluded.address",
                user.id(), p.district(), p.address());
        db.update("INSERT INTO notification_preferences VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET email_enabled=excluded.email_enabled", user.id(), p.emailNotifications());
        return ApiResponse.done("Saved");
    }

    @GetMapping("/notifications")
    public ApiResponse<List<Map<String, Object>>> notifications(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(db.list("SELECT id,title,body,read,created_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50", user.id()));
    }

    @PostMapping("/notifications/read")
    public ApiResponse<Void> read(@AuthenticationPrincipal AuthUser user) {
        db.update("UPDATE notifications SET read=true WHERE user_id=?", user.id());
        return ApiResponse.done("Marked as read");
    }

    @GetMapping("/export")
    public ApiResponse<Map<String, Object>> export(@AuthenticationPrincipal AuthUser user) {
        return ApiResponse.ok(Map.of("profile", me(user).data(),
                "orders", db.list("SELECT number,status,total,created_at,contact_name,contact_phone,address FROM orders WHERE customer_id=?", user.id()),
                "serviceRequests", db.list("SELECT reference,status,details,created_at FROM service_requests WHERE customer_id=?", user.id()),
                "tickets", db.list("SELECT subject,status,created_at FROM support_tickets WHERE customer_id=?", user.id())));
    }

    /** Anonymises the account. Financial records are retained without the login identity. */
    @PostMapping("/delete")
    @Transactional
    public ApiResponse<Void> delete(@Valid @RequestBody Confirm c, @AuthenticationPrincipal AuthUser user) {
        if (!user.roles().equals(java.util.Set.of("CUSTOMER"))) throw ApiException.bad("Staff accounts are removed by an administrator");
        String hash = db.value(String.class, "SELECT password_hash FROM users WHERE id=?", user.id());
        if (!encoder.matches(c.password(), hash)) throw ApiException.bad("Your password is incorrect");
        db.update("UPDATE users SET email='deleted-'||id||'@invalid', full_name='Deleted user', phone=NULL, status='DEACTIVATED', "
                + "marketing_consent=false, token_version=token_version+1 WHERE id=?", user.id());
        db.update("DELETE FROM customer_profiles WHERE user_id=?", user.id());
        db.update("DELETE FROM refresh_tokens WHERE user_id=?", user.id());
        audit.log(user.id(), "ACCOUNT_DELETED", "user", user.id(), null, null);
        return ApiResponse.done("Your account has been deleted");
    }
}
