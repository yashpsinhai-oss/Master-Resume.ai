package local.resume;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class AnswerController {
    private final JdbcClient db;

    AnswerController(JdbcClient db) {
        this.db = db;
    }

    record Answer(long id, String question, String response, OffsetDateTime reviewedAt,
                  long revision, long applications) {}
    record Draft(@NotBlank @Size(max = 250) String question,
                 @NotBlank @Size(max = 4000) String response) {
        String normalizedQuestion() {
            return question.strip().replaceAll("(?U)\\s+", " ");
        }
    }
    record Edit(@Valid @NotNull Draft draft, @Positive long revision) {}
    record Copy(@Positive long revision) {}

    private static final String ANSWERS = """
            SELECT a.id, a.question, a.response, a.reviewed_at, a.revision,
                   (SELECT count(*) FROM answer_use u WHERE u.answer_id = a.id) AS applications
            FROM saved_answer a
            """;

    @GetMapping("/answers")
    List<Answer> list() {
        return db.sql(ANSWERS + " ORDER BY applications DESC, a.id DESC").query(Answer.class).list();
    }

    @PostMapping(value = "/answers", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    Answer create(@Valid @RequestBody Draft draft) {
        return save("""
                INSERT INTO saved_answer (question, response) VALUES (?, ?)
                RETURNING id
                """, draft.normalizedQuestion(), draft.response().strip());
    }

    @PutMapping(value = "/answers/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    Answer edit(@PathVariable long id, @Valid @RequestBody Edit edit) {
        return save("""
                UPDATE saved_answer SET question = ?, response = ?, reviewed_at = now(), revision = revision + 1
                WHERE id = ? AND revision = ? RETURNING id
                """, edit.draft().normalizedQuestion(), edit.draft().response().strip(), id, edit.revision());
    }

    private Answer save(String sql, Object... params) {
        try {
            long id = db.sql(sql).params(params).query(Long.class).optional()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                            "This answer changed in another tab. Reload before editing it again."));
            return find(id);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This question already exists. Edit the saved answer.");
        }
    }

    @PutMapping(value = "/applications/{jobId}/answers/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    Answer recordCopy(@PathVariable long jobId, @PathVariable long id, @Valid @RequestBody Copy copy) {
        // A repeat copy for the same application returns the existing pair.
        db.sql("""
                INSERT INTO answer_use (answer_id, application_id)
                SELECT a.id, j.id FROM saved_answer a CROSS JOIN application j
                WHERE a.id = ? AND a.revision = ? AND j.id = ?
                ON CONFLICT (answer_id, application_id) DO UPDATE SET application_id = EXCLUDED.application_id
                RETURNING answer_id
                """).params(id, copy.revision(), jobId).query(Long.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "The answer changed or the application is unavailable. Reload to check."));
        return find(id);
    }

    private Answer find(long id) {
        return db.sql(ANSWERS + " WHERE a.id = ?").param(id).query(Answer.class).single();
    }
}
