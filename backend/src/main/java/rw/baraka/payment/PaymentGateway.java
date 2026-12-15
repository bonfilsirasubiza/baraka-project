package rw.baraka.payment;

/**
 * A live provider (MTN MoMo, Airtel Money, card processor) implements this and confirms
 * payments through the signed webhook. None is live yet: each needs merchant credentials.
 */
public interface PaymentGateway {
    boolean supports(String method);

    /** Returns instructions for the payer. Must not mark anything as paid. */
    String initiate(String reference, java.math.BigDecimal amount, String phone);
}
