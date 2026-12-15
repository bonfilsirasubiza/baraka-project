package rw.baraka.common;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/** Local private storage. File type is decided from the content, never from the client's name or header. */
@Component
public class FileStore {
    public record Stored(String name, String contentType, long size) {
    }

    private final Path root;

    public FileStore(@Value("${app.upload-dir}") String dir) {
        root = Path.of(dir).toAbsolutePath().normalize();
    }

    public Stored save(String folder, MultipartFile file, boolean allowPdf) {
        try {
            byte[] b = file.getBytes();
            String type = sniff(b);
            if (type == null || (!allowPdf && type.equals("application/pdf"))) {
                throw ApiException.bad("Only " + (allowPdf ? "PDF, " : "") + "JPEG, PNG or WebP files are accepted");
            }
            String ext = type.substring(type.indexOf('/') + 1);
            String name = UUID.randomUUID() + "." + ext;
            Path dir = root.resolve(folder);
            Files.createDirectories(dir);
            Files.write(dir.resolve(name), b);
            return new Stored(name, type, b.length);
        } catch (IOException e) {
            throw new IllegalStateException("Could not store file", e);
        }
    }

    public byte[] read(String folder, String name) {
        Path p = root.resolve(folder).resolve(name).normalize();
        if (!p.startsWith(root.resolve(folder)) || !Files.isRegularFile(p)) throw ApiException.notFound();
        try {
            return Files.readAllBytes(p);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    static String sniff(byte[] b) {
        if (b.length < 12) return null;
        if (b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F') return "application/pdf";
        if ((b[0] & 0xff) == 0xFF && (b[1] & 0xff) == 0xD8 && (b[2] & 0xff) == 0xFF) return "image/jpeg";
        if ((b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        return null;
    }
}
