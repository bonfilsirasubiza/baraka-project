package rw.baraka.auth;

import java.util.Set;

public record AuthUser(long id, String email, String name, Set<String> roles, Set<String> permissions) {
    public boolean can(String permission) {
        return permissions.contains(permission);
    }

    public boolean isSuperAdmin() {
        return roles.contains("SUPER_ADMIN");
    }
}
