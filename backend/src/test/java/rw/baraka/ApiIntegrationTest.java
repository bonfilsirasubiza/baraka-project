package rw.baraka;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Boots the whole application against PostgreSQL. Needs Docker. */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.jwt-secret=test-secret-test-secret-test-secret-123", "app.cookie-secure=false",
        "app.bootstrap.email=root@test.rw", "app.bootstrap.password=Str0ng-Test-Password",
        "app.cors-origins=http://localhost:5173",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed"})
class ApiIntegrationTest {
    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    TestRestTemplate http;

    private String login(String email, String password) {
        JsonNode body = http.postForObject("/api/v1/auth/login", Map.of("email", email, "password", password), JsonNode.class);
        return body.path("data").path("accessToken").asText();
    }

    private int get(String path, String token) {
        HttpHeaders h = new HttpHeaders();
        if (token != null) h.setBearerAuth(token);
        return http.exchange(path, HttpMethod.GET, new HttpEntity<>(h), String.class).getStatusCode().value();
    }

    @Test
    void permissionsAreEnforcedByTheServer() {
        http.postForObject("/api/v1/auth/register", Map.of("email", "c@test.rw", "password", "Customer-Pass-1",
                "fullName", "Customer", "marketingConsent", false), JsonNode.class);
        String customer = login("c@test.rw", "Customer-Pass-1");
        String admin = login("root@test.rw", "Str0ng-Test-Password");

        assertThat(get("/api/v1/products", null)).isEqualTo(200);
        assertThat(get("/api/v1/orders", null)).isEqualTo(401);
        assertThat(get("/api/v1/admin/users", customer)).isEqualTo(403);
        assertThat(get("/api/v1/admin/resources/expenses", customer)).isEqualTo(403);
        assertThat(get("/api/v1/admin/dashboard", customer)).isEqualTo(403);
        assertThat(get("/api/v1/admin/users", admin)).isEqualTo(200);
        assertThat(get("/api/v1/admin/dashboard", admin)).isEqualTo(200);
        for (String report : new String[]{"finance", "sales", "orders", "payments", "refunds", "expenses", "products", "categories",
                "stock", "stock-movements", "suppliers", "customers", "deliveries", "marketing", "services", "staff"}) {
            assertThat(get("/api/v1/admin/reports/" + report, admin)).as(report).isEqualTo(200);
            assertThat(get("/api/v1/admin/reports/" + report + "?format=pdf", admin)).as(report + " pdf").isEqualTo(200);
        }
        for (String resource : new String[]{"products", "categories", "brands", "warehouses", "suppliers", "purchases", "delivery-zones",
                "promotions", "advertisements", "digital-services", "content", "warranties", "repairs", "expenses"}) {
            assertThat(get("/api/v1/admin/resources/" + resource + "?q=a", admin)).as(resource).isEqualTo(200);
        }
    }
}
