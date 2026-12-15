package rw.baraka.auth;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rw.baraka.common.ApiException;
import rw.baraka.common.ApiResponse;
import rw.baraka.common.Audit;
import rw.baraka.common.Db;
import rw.baraka.common.Hashing;
import rw.baraka.notify.Mailer;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private static final String COOKIE = "brk_refresh";
    private static final String PHONE = "^\\+2507[0-9]{8}$";

    public record Register(@NotBlank @Email String email, @NotBlank @Size(min = 8, max = 72) String password,
                           @NotBlank @Size(max = 100) String fullName, @Pattern(regexp = PHONE) String phone,
                           boolean marketingConsent) {
    }

    public record Login(@NotBlank String email, @NotBlank String password) {
    }

    public record EmailOnly(@NotBlank @Email String email) {
    }

    public record Token(@NotBlank String token) {
    }

    public record Reset(@NotBlank String token, @NotBlank @Size(min = 8, max = 72) String password) {
    }

    private final Db db;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final Mailer mailer;
    private final Audit audit;
    private final boolean secureCookie;
    private final String publicUrl;
    private final String dummyHash;

    public AuthController(Db db, PasswordEncoder encoder, JwtService jwt, Mailer mailer, Audit audit,
                          @Value("${app.cookie-secure}") boolean secureCookie, @Value("${app.public-url}") String publicUrl) {
        this.db = db;
        this.encoder = encoder;
        this.jwt = jwt;
        this.mailer = mailer;
        this.audit = audit;
        this.secureCookie = secureCookie;
        this.publicUrl = publicUrl;
        this.dummyHash = encoder.encode("timing-equaliser");
    }

    @PostMapping("/register")
    public ApiResponse<Void> register(@Valid @RequestBody Register r) {
        String email = r.email().trim().toLowerCase();
        Long id = db.value(Long.class, "INSERT INTO users(email,password_hash,full_name,phone,marketing_consent) VALUES(?,?,?,?,?) RETURNING id",
                email, encoder.encode(r.password()), r.fullName().trim(), r.phone(), r.marketingConsent());
        db.update("INSERT INTO user_roles SELECT ?, id FROM roles WHERE code='CUSTOMER'", id);
        db.update("INSERT INTO customer_profiles(user_id) VALUES(?)", id);
        sendToken(id, email, "VERIFY", "Verify your BARAKA account", "/verify?token=");
        return ApiResponse.done("Account created");
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, Object>> login(@Valid @RequestBody Login r, HttpServletResponse res) {
        List<Map<String, Object>> found = db.list("SELECT id,password_hash,status,token_version, coalesce(locked_until>now(),false) AS locked "
                + "FROM users WHERE lower(email)=lower(?)", r.email().trim());
        if (found.isEmpty()) {
            encoder.matches(r.password(), dummyHash);
            throw ApiException.unauthorized("Wrong email or password");
        }
        Map<String, Object> u = found.get(0);
        long id = ((Number) u.get("id")).longValue();
        if ((Boolean) u.get("locked")) throw ApiException.unauthorized("Too many attempts. Try again in 15 minutes");
        if (!encoder.matches(r.password(), (String) u.get("passwordHash"))) {
            db.update("UPDATE users SET failed_logins=CASE WHEN failed_logins>=4 THEN 0 ELSE failed_logins+1 END, "
                    + "locked_until=CASE WHEN failed_logins>=4 THEN now()+interval '15 minutes' ELSE locked_until END WHERE id=?", id);
            audit.log(id, "LOGIN_FAILED", "user", id, null, null);
            throw ApiException.unauthorized("Wrong email or password");
        }
        if (!"ACTIVE".equals(u.get("status"))) throw ApiException.unauthorized("This account is not active");
        db.update("UPDATE users SET failed_logins=0, locked_until=NULL WHERE id=?", id);
        audit.log(id, "LOGIN", "user", id, null, null);
        return ApiResponse.ok(session(id, ((Number) u.get("tokenVersion")).intValue(), UUID.randomUUID(), res));
    }

    /** Rotating refresh token. Replaying a used token revokes the whole family. */
    @PostMapping("/refresh")
    public ApiResponse<Map<String, Object>> refresh(@CookieValue(name = COOKIE, required = false) String token,
                                                    HttpServletResponse res) {
        if (token == null) throw ApiException.unauthorized("Not signed in");
        String hash = Hashing.sha256(token);
        List<Map<String, Object>> used = db.list("UPDATE refresh_tokens t SET used_at=now() FROM users u WHERE t.token_hash=? "
                + "AND t.used_at IS NULL AND t.expires_at>now() AND u.id=t.user_id AND u.status='ACTIVE' "
                + "RETURNING t.user_id, t.family::text AS family, u.token_version", hash);
        if (used.isEmpty()) {
            db.update("DELETE FROM refresh_tokens WHERE family IN (SELECT family FROM refresh_tokens WHERE token_hash=? AND used_at IS NOT NULL)", hash);
            throw ApiException.unauthorized("Session expired");
        }
        Map<String, Object> t = used.get(0);
        return ApiResponse.ok(session(((Number) t.get("userId")).longValue(), ((Number) t.get("tokenVersion")).intValue(),
                UUID.fromString((String) t.get("family")), res));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(@CookieValue(name = COOKIE, required = false) String token, HttpServletResponse res) {
        if (token != null) {
            db.update("DELETE FROM refresh_tokens WHERE family IN (SELECT family FROM refresh_tokens WHERE token_hash=?)", Hashing.sha256(token));
        }
        res.addHeader(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO));
        return ApiResponse.done("Signed out");
    }

    @PostMapping("/verify-email")
    public ApiResponse<Void> verify(@Valid @RequestBody Token t) {
        db.update("UPDATE users SET email_verified=true WHERE id=?", consume(t.token(), "VERIFY"));
        return ApiResponse.done("Email verified");
    }

    @PostMapping("/forgot-password")
    public ApiResponse<Void> forgot(@Valid @RequestBody EmailOnly r) {
        for (Map<String, Object> u : db.list("SELECT id,email FROM users WHERE lower(email)=lower(?) AND status='ACTIVE'", r.email())) {
            sendToken(((Number) u.get("id")).longValue(), (String) u.get("email"), "RESET", "Reset your BARAKA password", "/reset?token=");
        }
        return ApiResponse.done("If the account exists, a reset link has been sent");
    }

    @PostMapping("/reset-password")
    public ApiResponse<Void> reset(@Valid @RequestBody Reset r) {
        long id = consume(r.token(), "RESET");
        db.update("UPDATE users SET password_hash=?, token_version=token_version+1, failed_logins=0, locked_until=NULL WHERE id=?",
                encoder.encode(r.password()), id);
        db.update("DELETE FROM refresh_tokens WHERE user_id=?", id);
        audit.log(id, "PASSWORD_RESET", "user", id, null, null);
        return ApiResponse.done("Password changed. Please sign in");
    }

    private long consume(String token, String purpose) {
        Long id = db.value(Long.class, "UPDATE user_tokens SET used_at=now() WHERE token_hash=? AND purpose=? AND used_at IS NULL "
                + "AND expires_at>now() RETURNING user_id", Hashing.sha256(token), purpose);
        if (id == null) throw ApiException.bad("This link is invalid or has expired");
        return id;
    }

    private void sendToken(long userId, String email, String purpose, String subject, String path) {
        String token = Hashing.randomToken();
        db.update("INSERT INTO user_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,now()+interval '1 hour')",
                Hashing.sha256(token), userId, purpose);
        mailer.send(email, subject, "Open this link within one hour: " + publicUrl + path + token);
    }

    private Map<String, Object> session(long userId, int version, UUID family, HttpServletResponse res) {
        String refresh = Hashing.randomToken();
        db.update("INSERT INTO refresh_tokens(token_hash,user_id,family,expires_at) VALUES(?,?,?::uuid,now()+interval '14 days')",
                Hashing.sha256(refresh), userId, family.toString());
        res.addHeader(HttpHeaders.SET_COOKIE, cookie(refresh, Duration.ofDays(14)));
        Map<String, Object> user = db.one("SELECT u.id,u.email,u.full_name,u.phone,c.district FROM users u "
                + "LEFT JOIN customer_profiles c ON c.user_id=u.id WHERE u.id=?", userId);
        List<Object> roles = db.list("SELECT r.code FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=?", userId)
                .stream().map(m -> m.get("code")).toList();
        List<Object> perms = db.list("SELECT DISTINCT rp.permission FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id WHERE ur.user_id=?", userId)
                .stream().map(m -> m.get("permission")).toList();
        user.put("roles", roles);
        user.put("permissions", perms);
        return Map.of("accessToken", jwt.issue(userId, version), "user", user);
    }

    private String cookie(String value, Duration age) {
        return ResponseCookie.from(COOKIE, value).httpOnly(true).secure(secureCookie).sameSite("Strict")
                .path("/api/v1/auth").maxAge(age).build().toString();
    }
}
