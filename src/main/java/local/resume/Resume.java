package local.resume;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.UUID;

record Resume(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Email @Size(max = 160) String email,
        @NotNull @Size(max = 50) String phone,
        @NotNull @Size(max = 100) String location,
        @NotNull @Size(max = 200) String education,
        @NotBlank @Size(max = 180) String role,
        @NotBlank @Size(max = 180) String project,
        @NotEmpty @Size(max = 50) List<@NotNull @Valid Bullet> bullets) {

    enum Section { ROLE, PROJECT }

    record Bullet(@NotNull UUID id, @NotNull Section section,
                  @NotBlank @Size(max = 700) String text,
                  @NotNull @Size(max = 20) List<@NotBlank @Size(max = 60) String> tags) {}

    Resume withBullets(List<Bullet> selected) {
        return new Resume(name, email, phone, location, education, role, project, selected);
    }
}
