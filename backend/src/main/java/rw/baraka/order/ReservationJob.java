package rw.baraka.order;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import rw.baraka.common.Db;

@Component
public class ReservationJob {
    private final Db db;

    public ReservationJob(Db db) {
        this.db = db;
    }

    @Scheduled(fixedDelay = 60000, initialDelay = 60000)
    public void release() {
        db.call("SELECT expire_reservations()");
    }
}
