package local.resume;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.util.List;
import java.util.stream.Stream;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
class ResumePdf {
    private final File regular;
    private final File bold;

    ResumePdf(@Value("${resume.font}") File regular, @Value("${resume.bold-font}") File bold) {
        this.regular = regular;
        this.bold = bold;
    }

    byte[] render(Resume resume) throws IOException {
        try (var document = new PDDocument(); var bytes = new ByteArrayOutputStream()) {
            var page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            document.getDocumentInformation().setTitle(resume.name() + " - Resume");
            var body = PDType0Font.load(document, regular);
            var heading = PDType0Font.load(document, bold);
            try (var stream = new PDPageContentStream(document, page)) {
                var layout = new Layout(stream, body, heading);
                layout.line(resume.name(), heading, 23, 0);
                layout.line(String.join("  |  ", Stream.of(resume.email(), resume.phone(), resume.location())
                        .filter(value -> !value.isBlank()).toList()), body, 10, 0);
                layout.section(resume, Resume.Section.ROLE, "Experience", resume.role());
                layout.section(resume, Resume.Section.PROJECT, "Projects", resume.project());
                if (!resume.education().isBlank()) {
                    layout.heading("Education");
                    layout.line(resume.education(), body, 11, 0);
                }
            }
            document.save(bytes);
            return bytes.toByteArray();
        } catch (IllegalArgumentException unsupportedCharacter) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "The PDF font cannot display a character in your resume. Check for emoji or special symbols.");
        }
    }

    private static class Layout {
        private final PDPageContentStream stream;
        private final PDType0Font body;
        private final PDType0Font bold;
        private float y = PDRectangle.A4.getHeight() - 48;

        Layout(PDPageContentStream stream, PDType0Font body, PDType0Font bold) {
            this.stream = stream;
            this.body = body;
            this.bold = bold;
        }

        void heading(String title) throws IOException {
            y -= 15;
            line(title, bold, 14, 0);
        }

        void section(Resume resume, Resume.Section section, String title, String subtitle) throws IOException {
            List<Resume.Bullet> bullets = resume.bullets().stream()
                    .filter(bullet -> bullet.section() == section).toList();
            if (bullets.isEmpty()) return;
            heading(title);
            line(subtitle, bold, 11, 0);
            for (var bullet : bullets) {
                y -= 4;
                draw("•", body, 11, 0);
                line(bullet.text(), body, 11, 15);
            }
        }

        void line(String text, PDType0Font font, int size, int indent) throws IOException {
            float available = PDRectangle.A4.getWidth() - 88 - indent;
            String remaining = text.strip().replaceAll("\\s+", " ");
            while (!remaining.isEmpty()) {
                int end = 0;
                float width = 0;
                while (end < remaining.length()) {
                    int next = end + Character.charCount(remaining.codePointAt(end));
                    width += font.getStringWidth(remaining.substring(end, next)) * size / 1000;
                    if (width > available) break;
                    end = next;
                }
                if (end < remaining.length()) {
                    int space = remaining.lastIndexOf(' ', end);
                    if (space > 0) end = space;
                }
                draw(remaining.substring(0, end), font, size, indent);
                y -= size + 5;
                remaining = remaining.substring(end).stripLeading();
            }
        }

        void draw(String text, PDType0Font font, int size, int indent) throws IOException {
            if (y < 44) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "This resume exceeds one page. Remove or shorten a few achievements.");
            }
            stream.beginText();
            stream.setFont(font, size);
            stream.newLineAtOffset(44 + indent, y);
            stream.showText(text);
            stream.endText();
        }
    }
}
