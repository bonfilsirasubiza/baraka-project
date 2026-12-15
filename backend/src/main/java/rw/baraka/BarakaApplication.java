package rw.baraka;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling
public class BarakaApplication {
    public static void main(String[] args) {
        SpringApplication.run(BarakaApplication.class, args);
    }

    @Bean
    Clock clock() {
        return Clock.system(ZoneId.of("Africa/Kigali"));
    }
}
