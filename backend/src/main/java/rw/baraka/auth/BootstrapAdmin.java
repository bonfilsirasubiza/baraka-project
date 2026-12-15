package rw.baraka.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import rw.baraka.common.Db;

/** Creates the first Super Admin from environment variables, only when none exists. */
@Component
public class BootstrapAdmin implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(BootstrapAdmin.class);
    private final Db db;
    private final PasswordEncoder encoder;
    private final String email;
    private final String password;

    public BootstrapAdmin(Db db, PasswordEncoder encoder, @Value("${app.bootstrap.email}") String email,
                          @Value("${app.bootstrap.password}") String password) {
        this.db = db;
        this.encoder = encoder;
        this.email = email;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Long admins = db.value(Long.class, "SELECT count(*) FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE r.code='SUPER_ADMIN'");
        if (admins != null && admins > 0) return;
        if (email.isBlank() || password.length() < 12) {
            log.warn("No Super Admin yet. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (12+ characters) and restart.");
            return;
        }
        Long id = db.value(Long.class, "INSERT INTO users(email,password_hash,full_name,email_verified) VALUES(?,?,'Super Admin',true) RETURNING id",
                email.trim().toLowerCase(), encoder.encode(password));
        db.update("INSERT INTO user_roles SELECT ?, id FROM roles WHERE code='SUPER_ADMIN'", id);
        log.info("Super Admin created. Remove BOOTSTRAP_ADMIN_PASSWORD from the environment now.");
    }
}
