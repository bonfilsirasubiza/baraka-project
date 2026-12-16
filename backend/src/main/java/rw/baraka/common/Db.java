package rw.baraka.common;

import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Thin parameterised-SQL helper. Values are always bound, never concatenated. */
@Component
public class Db {
    private final JdbcTemplate jdbc;

    public Db(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Map<String, Object>> list(String sql, Object... args) {
        return jdbc.query(sql, this::row, args);
    }

    public Map<String, Object> one(String sql, Object... args) {
        return list(sql, args).stream().findFirst().orElseThrow(ApiException::notFound);
    }

    public <T> T value(Class<T> type, String sql, Object... args) {
        List<T> r = jdbc.queryForList(sql, type, args);
        return r.isEmpty() ? null : r.get(0);
    }

    public int update(String sql, Object... args) {
        return jdbc.update(sql, args);
    }

    public void call(String sql, Object... args) {
        jdbc.query(sql, rs -> { }, args);
    }

    public Map<String, Object> page(String select, String from, String orderBy, int page, int size, List<Object> args) {
        int limit = Math.max(1, Math.min(size, 100));
        int offset = Math.max(0, page) * limit;
        Long total = value(Long.class, "SELECT count(*) " + from, args.toArray());
        List<Map<String, Object>> items = list(select + " " + from + " ORDER BY " + orderBy
                + " LIMIT " + limit + " OFFSET " + offset, args.toArray());
        return Map.of("items", items, "total", total, "page", Math.max(0, page), "size", limit);
    }

    /** True when the database error comes from the optional pg_trgm search extension (missing or broken). */
    public static boolean isSearchExtensionFailure(Throwable e) {
        for (Throwable c = e; c != null; c = c.getCause()) {
            String m = c.getMessage() == null ? "" : c.getMessage().toLowerCase();
            if (m.contains("pg_trgm") || m.contains("trgm") || m.contains("could not load library")
                    || m.contains("could not access file") || (m.contains("operator does not exist") && m.contains("similarity"))) {
                return true;
            }
        }
        return false;
    }

    private Map<String, Object> row(ResultSet rs, int n) throws SQLException {
        ResultSetMetaData md = rs.getMetaData();
        Map<String, Object> out = new LinkedHashMap<>();
        for (int i = 1; i <= md.getColumnCount(); i++) {
            Object v = rs.getObject(i);
            if (v instanceof Timestamp t) v = t.toInstant().toString();
            else if (v instanceof java.sql.Date d) v = d.toString();
            out.put(camel(md.getColumnLabel(i)), v);
        }
        return out;
    }

    private static String camel(String s) {
        StringBuilder b = new StringBuilder();
        boolean up = false;
        for (char c : s.toCharArray()) {
            if (c == '_') up = true;
            else {
                b.append(up ? Character.toUpperCase(c) : c);
                up = false;
            }
        }
        return b.toString();
    }
}
