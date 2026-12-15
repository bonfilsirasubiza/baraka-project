package rw.baraka.common;

import java.sql.SQLException;
import java.util.stream.Collectors;
import org.postgresql.util.PSQLException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ErrorHandler {
    private static final Logger log = LoggerFactory.getLogger(ErrorHandler.class);

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ApiResponse<Void>> api(ApiException e) {
        return reply(e.status(), e.getMessage());
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ApiResponse<Void>> denied(AccessDeniedException e) {
        return reply(HttpStatus.FORBIDDEN, "You do not have permission for this action");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiResponse<Void>> invalid(MethodArgumentNotValidException e) {
        String msg = e.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + " " + f.getDefaultMessage()).collect(Collectors.joining(", "));
        return reply(HttpStatus.BAD_REQUEST, msg);
    }

    /** Business rules raised inside PostgreSQL arrive here. */
    @ExceptionHandler(DataAccessException.class)
    ResponseEntity<ApiResponse<Void>> data(DataAccessException e) {
        if (e.getMostSpecificCause() instanceof SQLException sql && sql.getSQLState() != null) {
            switch (sql.getSQLState()) {
                case "P0001":
                    String m = sql instanceof PSQLException p && p.getServerErrorMessage() != null
                            ? p.getServerErrorMessage().getMessage() : "Operation not allowed";
                    return reply(HttpStatus.CONFLICT, m);
                case "P0002":
                    return reply(HttpStatus.NOT_FOUND, "Not found");
                case "23505":
                    return reply(HttpStatus.CONFLICT, "A record with these details already exists");
                case "23503":
                    return reply(HttpStatus.CONFLICT, "A referenced record is missing or still in use");
                case "23514", "23502", "22P02", "22007":
                    return reply(HttpStatus.BAD_REQUEST, "Invalid or missing value (check quantities, stock and required fields)");
                default:
                    break;
            }
        }
        log.error("Database error", e);
        return reply(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiResponse<Void>> other(Exception e) {
        if (e instanceof ErrorResponse er) {
            return reply(HttpStatus.valueOf(er.getStatusCode().value()), "Request could not be processed");
        }
        log.error("Unhandled error", e);
        return reply(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong");
    }

    private ResponseEntity<ApiResponse<Void>> reply(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(ApiResponse.error(message));
    }
}
