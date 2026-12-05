import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;

public class BarakaServer {
    static final int PORT = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
    static final Path ROOT = Paths.get(System.getenv().getOrDefault("BARAKA_ROOT", "..")).toAbsolutePath().normalize();
    static final Path DIST = ROOT.resolve("frontend-react").resolve("dist");
    static final Path DATA_FILE = Paths.get(System.getenv().getOrDefault("BARAKA_DATA", "data.json")).toAbsolutePath().normalize();
    static final SecureRandom RANDOM = new SecureRandom();
    static final List<String> STATUSES = List.of(
            "Awaiting Payment", "Payment Submitted", "Paid", "Processing", "Shipped", "Delivered", "Cancelled");

    static final Map<String, User> usersByEmail = new ConcurrentHashMap<>();
    static final Map<String, User> usersByToken = new ConcurrentHashMap<>();
    static final List<Order> orders = new CopyOnWriteArrayList<>();
    static final List<ServiceRequest> requests = new CopyOnWriteArrayList<>();
    static final AtomicLong orderSeq = new AtomicLong(1000);
    static final AtomicLong requestSeq = new AtomicLong(2000);
    static final List<Product> PRODUCTS = new ArrayList<>();
    static final List<ServiceItem> SERVICES = new ArrayList<>();

    public static void main(String[] args) throws Exception {
        loadData();
        seedUsers();
        seedProducts();
        seedServices();
        saveData();

        HttpServer server = HttpServer.create(new InetSocketAddress(PORT), 0);
        server.createContext("/", BarakaServer::handle);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        System.out.println("Baraka Java API running on http://localhost:" + PORT);
        System.out.println("Serving React build from " + DIST);
    }

    static void handle(HttpExchange ex) throws IOException {
        try {
            Headers h = ex.getResponseHeaders();
            h.set("Access-Control-Allow-Origin", "*");
            h.set("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
            h.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
            if ("OPTIONS".equalsIgnoreCase(ex.getRequestMethod())) {
                ex.sendResponseHeaders(204, -1);
                ex.close();
                return;
            }

            String path = URLDecoder.decode(ex.getRequestURI().getPath(), StandardCharsets.UTF_8);
            if (path.startsWith("/api/")) {
                routeApi(ex, path.substring(4));
            } else {
                serveStatic(ex, path);
            }
        } catch (ApiError e) {
            sendJson(ex, e.status, map("error", e.getMessage()));
        } catch (Exception e) {
            e.printStackTrace();
            sendJson(ex, 500, map("error", "Server error: " + e.getMessage()));
        } finally {
            ex.close();
        }
    }

    static void routeApi(HttpExchange ex, String path) throws Exception {
        String method = ex.getRequestMethod().toUpperCase();
        if (path.equals("/health")) {
            sendJson(ex, 200, map("ok", true, "service", "baraka-java", "time", Instant.now().toString()));
            return;
        }
        if (path.equals("/products") && method.equals("GET")) {
            sendJson(ex, 200, PRODUCTS.stream().map(BarakaServer::productJson).toList());
            return;
        }
        if (path.equals("/services") && method.equals("GET")) {
            sendJson(ex, 200, SERVICES.stream().map(BarakaServer::serviceJson).toList());
            return;
        }
        if (path.equals("/auth/register") && method.equals("POST")) {
            Map<String, Object> body = body(ex);
            String name = str(body, "name");
            String email = str(body, "email").toLowerCase();
            String phone = str(body, "phone");
            String password = str(body, "password");
            if (name.length() < 2) throw new ApiError(400, "Enter your full name");
            if (!email.contains("@") || email.length() < 5) throw new ApiError(400, "Enter a valid email");
            if (password.length() < 6) throw new ApiError(400, "Password must be at least 6 characters");
            if (usersByEmail.containsKey(email)) throw new ApiError(409, "An account with that email already exists");
            User u = createUser(name, email, phone, password, "Customer");
            saveData();
            sendJson(ex, 201, authJson(u));
            return;
        }
        if (path.equals("/auth/login") && method.equals("POST")) {
            Map<String, Object> body = body(ex);
            String email = str(body, "email").toLowerCase();
            String password = str(body, "password");
            User u = usersByEmail.get(email);
            if (u == null || !verifyPassword(password, u.salt, u.hash)) {
                throw new ApiError(401, "Email or password is incorrect");
            }
            sendJson(ex, 200, authJson(u));
            return;
        }
        if (path.equals("/auth/me") && method.equals("GET")) {
            sendJson(ex, 200, userJson(requireUser(ex)));
            return;
        }
        if (path.equals("/orders") && method.equals("GET")) {
            User u = requireUser(ex);
            List<Order> list = isAdmin(u) ? orders : orders.stream().filter(o -> o.userId.equals(u.id)).toList();
            sendJson(ex, 200, list.stream().map(BarakaServer::orderJson).toList());
            return;
        }
        if (path.equals("/orders") && method.equals("POST")) {
            User u = requireUser(ex);
            Map<String, Object> body = body(ex);
            String methodName = str(body, "method");
            String phone = str(body, "phone");
            if (!List.of("momo", "airtel", "cash").contains(methodName)) throw new ApiError(400, "Choose a valid payment method");
            if (phone.length() < 7) throw new ApiError(400, "Enter a phone number for payment confirmation");
            List<Object> rawItems = list(body.get("items"));
            if (rawItems.isEmpty()) throw new ApiError(400, "Your cart is empty");
            List<OrderItem> items = new ArrayList<>();
            int total = 0;
            for (Object raw : rawItems) {
                Map<String, Object> item = asMap(raw);
                int id = (int) num(item.get("id"));
                int qty = Math.max(1, (int) num(item.get("q")));
                Product p = PRODUCTS.stream().filter(x -> x.id == id).findFirst()
                        .orElseThrow(() -> new ApiError(400, "Unknown product: " + id));
                items.add(new OrderItem(p.id, p.name, p.price, qty));
                total += p.price * qty;
            }
            String id = "#" + orderSeq.incrementAndGet();
            Order o = new Order(id, u.id, u.name, items, total, methodName, phone, "Awaiting Payment", System.currentTimeMillis());
            orders.add(o);
            saveData();
            sendJson(ex, 201, orderJson(o));
            return;
        }
        if (path.startsWith("/orders/") && path.endsWith("/status") && method.equals("PATCH")) {
            User u = requireUser(ex);
            if (!isAdmin(u)) throw new ApiError(403, "Admin access required");
            String id = path.substring("/orders/".length(), path.length() - "/status".length());
            Order o = findOrder(id);
            Map<String, Object> body = body(ex);
            String status = str(body, "status");
            if (!STATUSES.contains(status)) throw new ApiError(400, "Invalid order status");
            o.status = status;
            saveData();
            sendJson(ex, 200, orderJson(o));
            return;
        }
        if (path.startsWith("/orders/") && path.endsWith("/proof") && method.equals("PATCH")) {
            User u = requireUser(ex);
            String id = path.substring("/orders/".length(), path.length() - "/proof".length());
            Order o = findOrder(id);
            if (!isAdmin(u) && !o.userId.equals(u.id)) throw new ApiError(403, "You cannot update this order");
            String txn = str(body(ex), "txn").toUpperCase();
            if (!txn.matches("^[A-Z0-9]{8,16}$")) throw new ApiError(400, "Enter a valid 8-16 character transaction ID");
            o.txn = txn;
            o.status = "Payment Submitted";
            saveData();
            sendJson(ex, 200, orderJson(o));
            return;
        }
        if (path.equals("/requests") && method.equals("GET")) {
            User u = requireUser(ex);
            List<ServiceRequest> list = isAdmin(u) ? requests : requests.stream().filter(r -> r.userId.equals(u.id)).toList();
            sendJson(ex, 200, list.stream().map(BarakaServer::requestJson).toList());
            return;
        }
        if (path.equals("/requests") && method.equals("POST")) {
            User u = requireUser(ex);
            Map<String, Object> body = body(ex);
            String service = str(body, "service");
            String phone = str(body, "phone");
            String details = str(body, "details");
            if (service.isEmpty()) throw new ApiError(400, "Choose a service");
            if (phone.length() < 7) throw new ApiError(400, "Enter a valid phone number");
            if (details.length() < 3) throw new ApiError(400, "Describe your request");
            ServiceRequest r = new ServiceRequest("#R" + requestSeq.incrementAndGet(), u.id, u.name,
                    service, phone, details, "New", System.currentTimeMillis());
            requests.add(r);
            saveData();
            sendJson(ex, 201, requestJson(r));
            return;
        }
        throw new ApiError(404, "Endpoint not found");
    }

    static void serveStatic(HttpExchange ex, String path) throws IOException {
        boolean head = "HEAD".equalsIgnoreCase(ex.getRequestMethod());
        if (!"GET".equalsIgnoreCase(ex.getRequestMethod()) && !head) {
            sendJson(ex, 405, map("error", "Method not allowed"));
            return;
        }
        Path base = DIST;
        String rel = path.equals("/") ? "/index.html" : path;
        if (rel.startsWith("/electronicimage/") || rel.startsWith("/serviceimage/")) base = ROOT;
        Path file = base.resolve(rel.substring(1)).normalize();
        if (!file.startsWith(base) || !Files.exists(file) || Files.isDirectory(file)) {
            Path fallback = DIST.resolve("index.html");
            if (!rel.contains(".") && Files.exists(fallback)) file = fallback;
            else {
                sendJson(ex, 404, map("error", "File not found"));
                return;
            }
        }
        byte[] bytes = Files.readAllBytes(file);
        ex.getResponseHeaders().set("Content-Type", contentType(file.toString()));
        if (head) {
            ex.getResponseHeaders().set("Content-Length", String.valueOf(bytes.length));
            ex.sendResponseHeaders(200, -1);
            return;
        }
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    static String contentType(String name) {
        String n = name.toLowerCase();
        if (n.endsWith(".html")) return "text/html; charset=utf-8";
        if (n.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (n.endsWith(".css")) return "text/css; charset=utf-8";
        if (n.endsWith(".json")) return "application/json; charset=utf-8";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    static User requireUser(HttpExchange ex) {
        String header = ex.getRequestHeaders().getFirst("Authorization");
        if (header == null || !header.startsWith("Bearer ")) throw new ApiError(401, "Please sign in");
        User u = usersByToken.get(header.substring(7).trim());
        if (u == null) throw new ApiError(401, "Session expired. Please sign in again.");
        return u;
    }

    static boolean isAdmin(User u) {
        return u != null && "Admin".equalsIgnoreCase(u.role);
    }

    static Order findOrder(String id) {
        return orders.stream().filter(o -> o.id.equals(id)).findFirst()
                .orElseThrow(() -> new ApiError(404, "Order not found"));
    }

    static Map<String, Object> body(HttpExchange ex) throws IOException {
        String raw = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        Object parsed = new JsonParser(raw).parse();
        return asMap(parsed);
    }

    static String str(Map<String, Object> m, String key) {
        Object v = m.get(key);
        return v == null ? "" : String.valueOf(v).trim();
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> asMap(Object o) {
        if (o instanceof Map<?, ?> m) return (Map<String, Object>) m;
        throw new ApiError(400, "Invalid JSON body");
    }

    @SuppressWarnings("unchecked")
    static List<Object> list(Object o) {
        if (o instanceof List<?> l) return (List<Object>) l;
        return List.of();
    }

    static double num(Object o) {
        if (o instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(String.valueOf(o)); } catch (Exception e) { return 0; }
    }

    static User createUser(String name, String email, String phone, String password, String role) {
        String salt = randomB64(16);
        User u = new User(UUID.randomUUID().toString(), name, email, phone, salt, hashPassword(password, salt), role, System.currentTimeMillis());
        usersByEmail.put(email, u);
        return u;
    }

    static User createUserHashed(String name, String email, String phone, String salt, String hash, String role) {
        User u = new User(UUID.randomUUID().toString(), name, email, phone, salt, hash, role, System.currentTimeMillis());
        usersByEmail.put(email, u);
        return u;
    }

    static void seedUsers() {
        if (!usersByEmail.containsKey("admin@barakashop.rw")) {
            createUserHashed("System Admin", "admin@barakashop.rw", "+250788000000",
                    "YmFyYWthLWFkbWluLTIwMjY=", "GUqg4RQKnv5PhOawtjSbr8qMFK7afl3ZVE5GcfAGRls=", "Admin");
        }
        if (!usersByEmail.containsKey("admin@baraka.shop")) {
            createUserHashed("Baraka Administrator", "admin@baraka.shop", "+250788000001",
                    "YmFyYWthLWFkbWluLTIwMjZi", "KS/fyLJrOQEOm5GAEMkF7ASemQTAfjJV2JZGJf6aHFM=", "Admin");
        }
    }

    static Map<String, Object> authJson(User u) {
        String token = UUID.randomUUID().toString() + UUID.randomUUID();
        usersByToken.put(token, u);
        return map("token", token, "user", userJson(u));
    }

    static Map<String, Object> userJson(User u) {
        return map("id", u.id, "name", u.name, "email", u.email, "phone", u.phone, "role", u.role, "created", u.created);
    }

    static String randomB64(int bytes) {
        byte[] b = new byte[bytes];
        RANDOM.nextBytes(b);
        return Base64.getEncoder().encodeToString(b);
    }

    static String hashPassword(String password, String saltB64) {
        try {
            byte[] salt = Base64.getDecoder().decode(saltB64);
            PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, 150000, 256);
            byte[] hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            return Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            throw new RuntimeException("Could not hash password", e);
        }
    }

    static boolean verifyPassword(String password, String saltB64, String expected) {
        try {
            byte[] actual = Base64.getDecoder().decode(hashPassword(password, saltB64));
            return MessageDigest.isEqual(actual, Base64.getDecoder().decode(expected));
        } catch (Exception e) {
            return false;
        }
    }

    static Map<String, Object> map(Object... kv) {
        LinkedHashMap<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < kv.length; i += 2) m.put(String.valueOf(kv[i]), kv[i + 1]);
        return m;
    }

    static void sendJson(HttpExchange ex, int status, Object value) throws IOException {
        byte[] bytes = Json.write(value).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    static String enc(String file) {
        return URLEncoder.encode(file, StandardCharsets.UTF_8).replace("+", "%20");
    }

    static String svg(String title, String icon) {
        String s = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 420'>"
                + "<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>"
                + "<stop stop-color='#eef2ff'/><stop offset='1' stop-color='#dbeafe'/></linearGradient></defs>"
                + "<rect width='800' height='420' fill='url(#g)'/>"
                + "<circle cx='400' cy='170' r='96' fill='#3b82f6' opacity='.14'/>"
                + "<text x='400' y='205' font-family='Arial,sans-serif' font-size='110' text-anchor='middle'>" + icon + "</text>"
                + "<text x='400' y='340' font-family='Arial,sans-serif' font-size='42' font-weight='700' fill='#0f172a' text-anchor='middle'>" + title + "</text></svg>";
        return "data:image/svg+xml;charset=UTF-8," + URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
    }

    static Map<String, Object> productJson(Product p) {
        return map("id", p.id, "name", p.name, "desc", p.desc, "price", p.price, "img", p.img,
                "badge", p.badge, "cat", p.cat, "r", p.r, "n", p.n);
    }

    static Map<String, Object> serviceJson(ServiceItem s) {
        return map("title", s.title, "desc", s.desc, "icon", s.icon, "time", s.time, "img", s.img);
    }

    static Map<String, Object> orderJson(Order o) {
        List<Map<String, Object>> items = o.items.stream()
                .map(i -> map("id", i.id, "name", i.name, "q", i.q, "price", i.price)).toList();
        return map("id", o.id, "userId", o.userId, "userName", o.userName, "items", items,
                "total", o.total, "method", o.method, "phone", o.phone, "status", o.status,
                "txn", o.txn, "created", Instant.ofEpochMilli(o.created).toString());
    }

    static Map<String, Object> requestJson(ServiceRequest r) {
        return map("id", r.id, "userId", r.userId, "userName", r.userName, "service", r.service,
                "phone", r.phone, "details", r.details, "status", r.status,
                "created", Instant.ofEpochMilli(r.created).toString());
    }

    static void seedProducts() {
        add(1, "iPhone 15 Pro Max", "256GB · Titanium · 5G camera system", 1450000, "iphone 15 Pro Max - Best Features in 2025.jpg", "New", "Smartphones", 4.9, 128);
        add(2, "Motorola Edge", "Slim 5G · 128GB · curved AMOLED", 620000, "Motorola edge.jpg", "Popular", "Smartphones", 4.7, 96);
        add(3, "Baraka Pro Mobile", "Reliable everyday smartphone", 385000, "Best mobile phone.jpg", null, "Smartphones", 4.6, 74);
        add(4, "Baraka Nova 5G", "Large display · long-life battery", 520000, "iphone 15 Pro Max - Best Features in 2025 (1).jpg", null, "Smartphones", 4.7, 61);
        add(5, "Itel IT5262", "Dual SIM · 4MB · built for basics", 68000, "Itel IT5262 (Green, 4 MB).jpg", "Best Seller", "Feature Phones", 4.6, 210);
        add(6, "Motorola A70 Keypad", "Dual SIM · 32GB expandable · 2.4 inch screen", 82000, "Motorola a70 keypad mobile Dual Sim with expandable memory upto 32GB,Camera, 2_4 inch.jpg", null, "Feature Phones", 4.5, 143);
        add(7, "Yingtai K5 Senior Phone", "Unlocked GSM · dual SIM · big buttons", 59000, "YINGTAI K5 Unlocked GSM Dual-SIM Senior Phone….jpg", null, "Feature Phones", 4.4, 88);
        add(8, "TTfone TT240", "Simple keypad phone · easy menus", 54000, "TTfone TT240 smart phone.jpg", null, "Feature Phones", 4.3, 67);
        add(9, "AirPods Max", "Over-ear wireless · noise cancelling", 890000, "Airpods Max Wireless.jpg", "Premium", "Audio", 4.9, 152);
        add(10, "OneOdio A70", "72h playtime · studio sound", 185000, "OneOdio A70 Bluetooth Headphones Over Ear, 72 Hrs Playtime, Monitor Level Stereo Sound Quality,.jpg", null, "Audio", 4.7, 118);
        add(11, "JBL Waterproof Earbuds", "Sweat proof · deep bass · case", 145000, "JBL Waterproof Earbuds.jpg", null, "Audio", 4.6, 96);
        add(12, "Wireless Bass Buds", "Pocket size · fast charging", 79000, "Wireless Ear Buds with Deep Bass.jpg", null, "Audio", 4.5, 81);
        add(13, "Apple Watch SE3", "GPS · fitness companion · 40mm", 690000, "Apple Watch SE3 GPS 40 mm -Smart Fitness Companion  workout partner -stylish, smart, unstoppable.jpg", "New", "Smartwatches", 4.8, 63);
        add(14, "i Watch 11", "Sleek black · premium design", 430000, "i Watch 11 – Sleek Black Smartwatch with Premium Modern Design.jpg", null, "Smartwatches", 4.7, 57);
        add(15, "Premium Tan Strap Watch", "Elegant strap · everyday smartwatch", 320000, "Premium Smartwatch with Elegant Tan Strap _ Modern Minimalist Design.jpg", null, "Smartwatches", 4.6, 45);
        add(16, "FILIEKEU Smart Watch", "Android compatible · activity tracking", 175000, "Amazon_com_ FILIEKEU Men Smart Watch for Android….jpg", null, "Smartwatches", 4.4, 39);
        add(17, "Lifesystems 545 Torch", "Rechargeable · 545 lumens · hand torch", 95000, "Lifesystems Intensity 545 Lumen Rechargeable LED Hand Torch.jpg", "Bright Pick", "Torches & Lights", 4.8, 74);
        add(18, "Lifesystems Hand Torch", "One size · rugged · emergency ready", 78000, "Lifesystems Intensity 545 Hand Torch - One Size.jpg", null, "Torches & Lights", 4.6, 52);
        add(19, "Ridge LED Torch", "Compact black torch · everyday carry", 42000, "Ridge LED Small Torch in Black _ Beacon Lighting.jpg", null, "Torches & Lights", 4.5, 41);
        add(20, "Flashlight Pro", "High output · simple grip · USB charge", 36000, "Download Flashlight PNG Image for Free.jpg", null, "Torches & Lights", 4.4, 35);
        add(21, "SanDisk Cruzer Blade 32GB", "USB 2.0 flash drive · reliable storage", 24000, "SanDisk 32 GB Cruzer Blade USB 2_0 Flash Drive - Black.jpg", "Value", "Storage & Power", 4.7, 88);
        add(22, "Adata 128GB USB", "USB 3.2 · fast file transfer", 42000, "Memoria USB Adata 128 GB 3_2.jpg", null, "Storage & Power", 4.8, 62);
        add(23, "Anker Zolo Power Bank", "10,000mAh · compact · USB-C", 89000, "Anker Zolo Magnetic Power Bank, Compact 10,000mAh….jpg", null, "Storage & Power", 4.9, 115);
        add(24, "Emergency Power Bank", "Portable charging for phone and buds", 65000, "Best Portable Chargers for Emergency Phone Battery Power.jpg", null, "Storage & Power", 4.6, 71);
    }

    static void add(int id, String name, String desc, int price, String file, String badge, String cat, double r, int n) {
        PRODUCTS.add(new Product(id, name, desc, price, "/electronicimage/" + enc(file), badge, cat, r, n));
    }

    static void seedServices() {
        SERVICES.add(new ServiceItem("Irembo Applications", "Birth certificates, land titles, police clearance, driving licence and every Irembo service, handled for you.", "📄", "Same day", "/serviceimage/" + enc("irembo.png")));
        SERVICES.add(new ServiceItem("RRA Tax Services", "Tax registration, filing and clearance certificates. Skip the queues and stay compliant.", "💰", "1–2 days", svg("RRA Tax Services", "💰")));
        SERVICES.add(new ServiceItem("RDB Business Registration", "Company registration and licensing to get your enterprise running legally and quickly.", "🏢", "2–3 days", "/serviceimage/" + enc("rdb.png")));
        SERVICES.add(new ServiceItem("RSSB Services", "Social security, pension and Mutuelle de Santé support: registration, contributions and member records.", "🛡️", "1–2 days", svg("RSSB Services", "🛡️")));
        SERVICES.add(new ServiceItem("RURA Services", "Rwanda Utilities Regulatory Authority applications, including transport and utility permits.", "⚡", "2–4 days", "/serviceimage/" + enc("rura.png")));
        SERVICES.add(new ServiceItem("Banking Agency", "Deposits, withdrawals and account management right in your neighbourhood.", "🏦", "Instant", "/serviceimage/" + enc("bank.png")));
        SERVICES.add(new ServiceItem("Mobile Money Agent", "MTN MoMo and Airtel Money cash-in, cash-out, airtime and bill payments.", "📱", "Instant", svg("Mobile Money", "📱")));
        SERVICES.add(new ServiceItem("Device Repair & Setup", "Screen replacement, software fixes, data transfer and new-device setup by certified technicians.", "🛠️", "1–3 days", svg("Device Repair", "🛠️")));
    }

    static synchronized void loadData() {
        if (!Files.exists(DATA_FILE)) return;
        try {
            String raw = Files.readString(DATA_FILE, StandardCharsets.UTF_8);
            if (raw.isBlank()) return;
            Map<String, Object> data = asMap(new JsonParser(raw).parse());
            for (Object o : list(data.get("users"))) {
                Map<String, Object> m = asMap(o);
                User u = new User(str(m, "id"), str(m, "name"), str(m, "email").toLowerCase(), str(m, "phone"),
                        str(m, "salt"), str(m, "hash"), str(m, "role"), (long) num(m.get("created")));
                usersByEmail.put(u.email, u);
            }
            for (Object o : list(data.get("orders"))) {
                Map<String, Object> m = asMap(o);
                List<OrderItem> items = new ArrayList<>();
                for (Object io : list(m.get("items"))) {
                    Map<String, Object> im = asMap(io);
                    items.add(new OrderItem((int) num(im.get("id")), str(im, "name"),
                            (int) num(im.get("price")), Math.max(1, (int) num(im.get("q")))));
                }
                Order order = new Order(str(m, "id"), str(m, "userId"), str(m, "userName"), items,
                        (int) num(m.get("total")), str(m, "method"), str(m, "phone"),
                        str(m, "status"), (long) num(m.get("created")));
                Object txn = m.get("txn");
                order.txn = txn == null ? null : String.valueOf(txn);
                orders.add(order);
            }
            for (Object o : list(data.get("requests"))) {
                Map<String, Object> m = asMap(o);
                requests.add(new ServiceRequest(str(m, "id"), str(m, "userId"), str(m, "userName"),
                        str(m, "service"), str(m, "phone"), str(m, "details"), str(m, "status"),
                        (long) num(m.get("created"))));
            }
            orderSeq.set((long) num(data.getOrDefault("orderSeq", 1000)));
            requestSeq.set((long) num(data.getOrDefault("requestSeq", 2000)));
            System.out.println("Loaded saved data from " + DATA_FILE);
        } catch (Exception e) {
            System.out.println("Could not load saved data: " + e.getMessage());
        }
    }

    static synchronized void saveData() {
        try {
            Map<String, Object> data = map(
                    "users", new ArrayList<>(usersByEmail.values()).stream().map(BarakaServer::rawUserJson).toList(),
                    "orders", orders.stream().map(BarakaServer::rawOrderJson).toList(),
                    "requests", requests.stream().map(BarakaServer::rawRequestJson).toList(),
                    "orderSeq", orderSeq.get(),
                    "requestSeq", requestSeq.get());
            Path parent = DATA_FILE.getParent();
            if (parent != null) Files.createDirectories(parent);
            Files.writeString(DATA_FILE, Json.write(data), StandardCharsets.UTF_8);
        } catch (Exception e) {
            System.out.println("Could not save data: " + e.getMessage());
        }
    }

    static Map<String, Object> rawUserJson(User u) {
        return map("id", u.id, "name", u.name, "email", u.email, "phone", u.phone,
                "salt", u.salt, "hash", u.hash, "role", u.role, "created", u.created);
    }

    static Map<String, Object> rawOrderJson(Order o) {
        List<Map<String, Object>> items = o.items.stream()
                .map(i -> map("id", i.id, "name", i.name, "price", i.price, "q", i.q)).toList();
        return map("id", o.id, "userId", o.userId, "userName", o.userName, "items", items,
                "total", o.total, "method", o.method, "phone", o.phone, "status", o.status,
                "txn", o.txn, "created", o.created);
    }

    static Map<String, Object> rawRequestJson(ServiceRequest r) {
        return map("id", r.id, "userId", r.userId, "userName", r.userName, "service", r.service,
                "phone", r.phone, "details", r.details, "status", r.status, "created", r.created);
    }

    static final class ApiError extends RuntimeException {
        final int status;
        ApiError(int status, String message) { super(message); this.status = status; }
    }

    static final class Product {
        final int id; final String name, desc, img, badge, cat; final int price; final double r; final int n;
        Product(int id, String name, String desc, int price, String img, String badge, String cat, double r, int n) {
            this.id = id; this.name = name; this.desc = desc; this.price = price; this.img = img; this.badge = badge; this.cat = cat; this.r = r; this.n = n;
        }
    }

    static final class ServiceItem {
        final String title, desc, icon, time, img;
        ServiceItem(String title, String desc, String icon, String time, String img) {
            this.title = title; this.desc = desc; this.icon = icon; this.time = time; this.img = img;
        }
    }

    static final class User {
        final String id, name, email, phone, salt, hash, role; final long created;
        User(String id, String name, String email, String phone, String salt, String hash, String role, long created) {
            this.id = id; this.name = name; this.email = email; this.phone = phone; this.salt = salt; this.hash = hash; this.role = role; this.created = created;
        }
    }

    static final class OrderItem {
        final int id; final String name; final int price; final int q;
        OrderItem(int id, String name, int price, int q) { this.id = id; this.name = name; this.price = price; this.q = q; }
    }

    static final class Order {
        final String id, userId, userName, method, phone; final List<OrderItem> items; final int total; final long created;
        String status; String txn;
        Order(String id, String userId, String userName, List<OrderItem> items, int total, String method, String phone, String status, long created) {
            this.id = id; this.userId = userId; this.userName = userName; this.items = items; this.total = total;
            this.method = method; this.phone = phone; this.status = status; this.created = created;
        }
    }

    static final class ServiceRequest {
        final String id, userId, userName, service, phone, details, status; final long created;
        ServiceRequest(String id, String userId, String userName, String service, String phone, String details, String status, long created) {
            this.id = id; this.userId = userId; this.userName = userName; this.service = service; this.phone = phone; this.details = details; this.status = status; this.created = created;
        }
    }

    static final class Json {
        static String write(Object v) {
            StringBuilder b = new StringBuilder();
            write(v, b);
            return b.toString();
        }
        static void write(Object v, StringBuilder b) {
            if (v == null) { b.append("null"); return; }
            if (v instanceof String s) { str(s, b); return; }
            if (v instanceof Number || v instanceof Boolean) { b.append(v); return; }
            if (v instanceof Map<?, ?> m) {
                b.append('{');
                boolean first = true;
                for (Map.Entry<?, ?> e : m.entrySet()) {
                    if (!first) b.append(',');
                    first = false;
                    str(String.valueOf(e.getKey()), b);
                    b.append(':');
                    write(e.getValue(), b);
                }
                b.append('}');
                return;
            }
            if (v instanceof Iterable<?> it) {
                b.append('[');
                boolean first = true;
                for (Object o : it) {
                    if (!first) b.append(',');
                    first = false;
                    write(o, b);
                }
                b.append(']');
                return;
            }
            str(String.valueOf(v), b);
        }
        static void str(String s, StringBuilder b) {
            b.append('"');
            for (int i = 0; i < s.length(); i++) {
                char c = s.charAt(i);
                switch (c) {
                    case '"' -> b.append("\\\"");
                    case '\\' -> b.append("\\\\");
                    case '\n' -> b.append("\\n");
                    case '\r' -> b.append("\\r");
                    case '\t' -> b.append("\\t");
                    default -> {
                        if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                        else b.append(c);
                    }
                }
            }
            b.append('"');
        }
    }

    static final class JsonParser {
        private final String s;
        private int i = 0;
        JsonParser(String s) { this.s = s == null ? "" : s; }
        Object parse() {
            skip();
            Object v = value();
            skip();
            return v;
        }
        Object value() {
            skip();
            if (i >= s.length()) throw new ApiError(400, "Empty JSON body");
            char c = s.charAt(i);
            if (c == '{') return obj();
            if (c == '[') return arr();
            if (c == '"') return str();
            if (c == 't') { expect("true"); return Boolean.TRUE; }
            if (c == 'f') { expect("false"); return Boolean.FALSE; }
            if (c == 'n') { expect("null"); return null; }
            return number();
        }
        Map<String, Object> obj() {
            Map<String, Object> m = new LinkedHashMap<>();
            i++; skip();
            if (peek() == '}') { i++; return m; }
            while (true) {
                skip();
                String key = str();
                skip(); expect(':'); skip();
                m.put(key, value());
                skip();
                char c = next();
                if (c == ',') continue;
                if (c == '}') break;
                throw new ApiError(400, "Invalid JSON object");
            }
            return m;
        }
        List<Object> arr() {
            List<Object> l = new ArrayList<>();
            i++; skip();
            if (peek() == ']') { i++; return l; }
            while (true) {
                l.add(value());
                skip();
                char c = next();
                if (c == ',') continue;
                if (c == ']') break;
                throw new ApiError(400, "Invalid JSON array");
            }
            return l;
        }
        String str() {
            skip();
            expect('"');
            StringBuilder b = new StringBuilder();
            while (i < s.length()) {
                char c = s.charAt(i++);
                if (c == '"') return b.toString();
                if (c != '\\') { b.append(c); continue; }
                char e = s.charAt(i++);
                switch (e) {
                    case '"' -> b.append('"');
                    case '\\' -> b.append('\\');
                    case '/' -> b.append('/');
                    case 'b' -> b.append('\b');
                    case 'f' -> b.append('\f');
                    case 'n' -> b.append('\n');
                    case 'r' -> b.append('\r');
                    case 't' -> b.append('\t');
                    case 'u' -> {
                        b.append((char) Integer.parseInt(s.substring(i, i + 4), 16));
                        i += 4;
                    }
                    default -> throw new ApiError(400, "Invalid JSON escape");
                }
            }
            throw new ApiError(400, "Unterminated JSON string");
        }
        Double number() {
            int start = i;
            while (i < s.length() && "-+.eE0123456789".indexOf(s.charAt(i)) >= 0) i++;
            try { return Double.parseDouble(s.substring(start, i)); }
            catch (Exception e) { throw new ApiError(400, "Invalid JSON number"); }
        }
        void skip() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
        char peek() { return i < s.length() ? s.charAt(i) : '\0'; }
        char next() { return i < s.length() ? s.charAt(i++) : '\0'; }
        void expect(char c) { skip(); if (next() != c) throw new ApiError(400, "Invalid JSON"); }
        void expect(String text) { if (!s.startsWith(text, i)) throw new ApiError(400, "Invalid JSON"); i += text.length(); }
    }
}
