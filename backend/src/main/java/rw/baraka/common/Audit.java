package rw.baraka.common;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

@Component
public class Audit {
    private final Db db;
    private final ObjectMapper json;

    public Audit(Db db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    public void log(Long actor, String action, String entity, Object entityId, Object before, Object after) {
        db.update("INSERT INTO audit_logs(actor_id,action,entity,entity_id,before_value,after_value) VALUES(?,?,?,?,?,?)",
                actor, action, entity, entityId == null ? null : String.valueOf(entityId), write(before), write(after));
    }

    private String write(Object o) {
        if (o == null) return null;
        try {
            return json.writeValueAsString(o);
        } catch (JsonProcessingException e) {
            return String.valueOf(o);
        }
    }
}
