package rw.baraka.notify;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import rw.baraka.common.Db;

/** Notification rows double as the email queue; failed sends are retried up to 3 times. */
@Service
public class Mailer {
    private static final Logger log = LoggerFactory.getLogger(Mailer.class);
    private final ObjectProvider<JavaMailSender> sender;
    private final Db db;
    private final Environment env;
    private final String host;
    private final String from;

    public Mailer(ObjectProvider<JavaMailSender> sender, Db db, Environment env,
                  @Value("${spring.mail.host:}") String host, @Value("${app.mail-from}") String from) {
        this.sender = sender;
        this.db = db;
        this.env = env;
        this.host = host;
        this.from = from;
    }

    public boolean send(String to, String subject, String body) {
        JavaMailSender s = sender.getIfAvailable();
        if (host.isBlank() || s == null) {
            if (env.acceptsProfiles(Profiles.of("dev"))) log.info("DEV mail to {}: {} | {}", to, subject, body);
            else log.warn("Email is not configured; a message was not sent");
            return false;
        }
        try {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from);
            m.setTo(to);
            m.setSubject(subject);
            m.setText(body);
            s.send(m);
            return true;
        } catch (MailException e) {
            log.warn("Email send failed: {}", e.getMessage());
            return false;
        }
    }

    @Scheduled(fixedDelay = 30000, initialDelay = 30000)
    public void flush() {
        if (host.isBlank()) {
            db.update("UPDATE notifications SET email_status='SKIPPED' WHERE email_status='PENDING'");
            return;
        }
        db.update("UPDATE notifications n SET email_status='SKIPPED' FROM notification_preferences p "
                + "WHERE p.user_id=n.user_id AND NOT p.email_enabled AND n.email_status='PENDING'");
        for (Map<String, Object> n : db.list("SELECT n.id,n.title,n.body,u.email FROM notifications n JOIN users u ON u.id=n.user_id "
                + "WHERE n.email_status='PENDING' ORDER BY n.id LIMIT 20")) {
            boolean ok = send((String) n.get("email"), (String) n.get("title"), (String) n.get("body"));
            db.update("UPDATE notifications SET email_attempts=email_attempts+1, email_status=CASE WHEN ? THEN 'SENT' "
                    + "WHEN email_attempts>=2 THEN 'FAILED' ELSE 'PENDING' END WHERE id=?", ok, n.get("id"));
        }
    }
}
