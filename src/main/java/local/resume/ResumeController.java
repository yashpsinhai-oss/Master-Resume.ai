package local.resume;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.net.URI;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class ResumeController {
    private final JdbcClient db;
    private final ObjectMapper json;
    private final ResumePdf renderer;

    ResumeController(JdbcClient db, ObjectMapper json, ResumePdf renderer) {
        this.db = db;
        this.json = json;
        this.renderer = renderer;
    }

    record Profile(long revision, @NotNull @Valid Resume content) {}
    record Job(@NotBlank @Size(max = 2048) String url,
               @NotBlank @Size(max = 200) String company,
               @NotBlank @Size(max = 200) String title,
               @NotBlank @Size(max = 100000) String description) {}
    record Application(long id, String url, String company, String title, String description,
                       Long submittedVersion, LocalDate appliedOn) {}
    record Selection(@Positive long revision, @NotEmpty List<@NotNull UUID> ids) {}
    record Version(long id, OffsetDateTime exportedAt) {}
    record Submission(@Positive long version, @NotNull @PastOrPresent LocalDate date) {}

    @GetMapping("/profile")
    Profile profile() {
        return db.sql("SELECT revision, content FROM profile").query((rs, row) -> {
            try {
                return new Profile(rs.getLong(1), json.readValue(rs.getString(2), Resume.class));
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("Cannot read profile", e);
            }
        }).optional().orElse(new Profile(0, null));
    }

    @PutMapping("/profile")
    Profile save(@Valid @RequestBody Profile input) throws JsonProcessingException {
        var bullets = input.content().bullets();
        if (bullets.stream().map(Resume.Bullet::id).distinct().count() != bullets.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each achievement needs a unique ID.");
        }
        String content = json.writeValueAsString(input.content());
        int updated = db.sql("""
                INSERT INTO profile (revision, content) VALUES (1, ?::jsonb)
                ON CONFLICT (singleton) DO UPDATE
                SET revision = profile.revision + 1, content = EXCLUDED.content
                WHERE profile.revision = ?
                """).params(content, input.revision()).update();
        if (updated == 0) throw staleProfile();
        return new Profile(input.revision() + 1, input.content());
    }

    @GetMapping("/applications")
    List<Application> applications() {
        return db.sql("""
                SELECT id, url, company, title, description, submitted_version, applied_on
                FROM application ORDER BY id DESC
                """).query(Application.class).list();
    }

    @PostMapping("/applications")
    Application open(@Valid @RequestBody Job job) {
        String url = job.url().strip();
        try {
            URI uri = URI.create(url);
            if (uri.getHost() == null || uri.getUserInfo() != null ||
                    !Set.of("http", "https").contains(uri.getScheme().toLowerCase(Locale.ROOT))) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid HTTP or HTTPS job link.");
        }
        return db.sql("""
                INSERT INTO application (url, company, title, description) VALUES (?, ?, ?, ?)
                ON CONFLICT (url) DO UPDATE SET url = EXCLUDED.url
                RETURNING id, url, company, title, description, submitted_version, applied_on
                """).params(url, job.company().strip(), job.title().strip(), job.description().strip())
                .query(Application.class).single();
    }

    @GetMapping("/applications/{id}/versions")
    List<Version> versions(@PathVariable long id) {
        return db.sql("""
                SELECT id, exported_at FROM resume_version WHERE application_id = ? ORDER BY id DESC
                """).param(id).query(Version.class).list();
    }

    private Resume snapshot(Selection selection) {
        Profile saved = profile();
        if (saved.revision() != selection.revision()) throw staleProfile();
        var byId = saved.content().bullets().stream()
                .collect(Collectors.toMap(Resume.Bullet::id, Function.identity()));
        var selected = selection.ids().stream().map(byId::remove).toList();
        if (selected.stream().anyMatch(Objects::isNull)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select distinct saved achievements.");
        }
        return saved.content().withBullets(selected);
    }

    private ResponseStatusException staleProfile() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Your profile changed. Reload to use the latest version.");
    }

    @PostMapping(value = "/preview", produces = MediaType.APPLICATION_PDF_VALUE)
    byte[] preview(@Valid @RequestBody Selection selection) throws IOException {
        return renderer.render(snapshot(selection));
    }

    @PostMapping("/applications/{id}/versions")
    Version export(@PathVariable long id, @Valid @RequestBody Selection selection) throws IOException {
        Resume resume = snapshot(selection);
        return db.sql("""
                INSERT INTO resume_version (application_id, snapshot, pdf)
                SELECT id, ?::jsonb, ? FROM application WHERE id = ?
                RETURNING id, exported_at
                """).params(json.writeValueAsString(resume), renderer.render(resume), id)
                .query(Version.class).optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @GetMapping("/applications/{id}/versions/{version}/pdf")
    ResponseEntity<byte[]> download(@PathVariable long id, @PathVariable long version) {
        byte[] pdf = db.sql("SELECT pdf FROM resume_version WHERE application_id = ? AND id = ?")
                .params(id, version).query(byte[].class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=resume-" + version + ".pdf")
                .body(pdf);
    }

    @PutMapping("/applications/{id}/submission")
    Application submit(@PathVariable long id, @Valid @RequestBody Submission submission) {
        return db.sql("""
                UPDATE application SET submitted_version = ?, applied_on = ?
                WHERE id = ? AND EXISTS (SELECT 1 FROM resume_version WHERE application_id = ? AND id = ?)
                RETURNING id, url, company, title, description, submitted_version, applied_on
                """).params(submission.version(), submission.date(), id, id, submission.version())
                .query(Application.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an exported resume for this job."));
    }
}
