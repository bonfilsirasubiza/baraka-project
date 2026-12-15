package rw.baraka.payment;

import java.math.BigDecimal;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.payments.mode", havingValue = "sandbox")
public class SandboxGateway implements PaymentGateway {
    @Override
    public boolean supports(String method) {
        return method.equals("MTN_MOMO") || method.equals("AIRTEL_MONEY") || method.equals("CARD");
    }

    @Override
    public String initiate(String reference, BigDecimal amount, String phone) {
        return "SANDBOX: no real money moves. Simulate the provider result below.";
    }
}
