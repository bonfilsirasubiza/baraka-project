package rw.baraka.common;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.LoggerContext;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.AppenderBase;
import jakarta.annotation.PostConstruct;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Keeps the most recent ERROR log events in memory for the Platform health page. */
@Component
public class RecentErrors extends AppenderBase<ILoggingEvent> {
    private static final int MAX = 100;
    private final List<Map<String, Object>> entries = new ArrayList<>();

    @PostConstruct
    void register() {
        LoggerContext context = (LoggerContext) LoggerFactory.getILoggerFactory();
        setContext(context);
        setName("recent-errors");
        start();
        context.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME).addAppender(this);
    }

    @Override
    protected void append(ILoggingEvent event) {
        if (!event.getLevel().isGreaterOrEqual(Level.ERROR)) return;
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("time", Instant.ofEpochMilli(event.getTimeStamp()).toString());
        row.put("level", event.getLevel().toString());
        row.put("logger", event.getLoggerName());
        String message = event.getFormattedMessage();
        if (event.getThrowableProxy() != null) {
            String extra = event.getThrowableProxy().getMessage();
            if (extra != null && !extra.isBlank() && (message == null || !message.contains(extra))) {
                message = (message == null ? "" : message + " — ") + extra;
            }
        }
        row.put("message", message == null ? "" : message);
        synchronized (entries) {
            entries.add(0, row);
            while (entries.size() > MAX) entries.remove(entries.size() - 1);
        }
    }

    public List<Map<String, Object>> recent(int limit) {
        synchronized (entries) {
            return new ArrayList<>(entries.subList(0, Math.min(limit, entries.size())));
        }
    }
}
