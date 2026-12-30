# Master Resume

A local, single-user job application workspace. Spring Boot serves the React build and a REST API on loopback. PostgreSQL stores the profile, jobs, exported PDFs and reusable answers.

## Run on this Windows machine

Open PowerShell in the project folder and run `./start.ps1`. Once Spring Boot starts, open [Master Resume](http://127.0.0.1:8080). Press Ctrl+C in the terminal to stop the app. If port 8080 is already in use, check whether the app is already running.

The local setup uses the Eclipse Java 21 runtime and project-local tools in `.local`. Run `./start.ps1 -Build` to reinstall locked frontend dependencies and rebuild after editing the source. To stop the local PostgreSQL instance after closing the app, run

```powershell
./.local/pgsql/bin/pg_ctl.exe -D .local/data stop
```

Keep `.local/data` and `.local/password` private. The database holds your personal details, saved answers and every exported PDF. The isolated `resume_test` database contains sample data. The default `postgres` database is for your own applications.

## Run from a fresh checkout

Install Java 21, Maven 3.9, Node 24 with npm and PostgreSQL. Create an empty PostgreSQL database for this app, then set `RESUME_DB_URL` to its JDBC URL, `RESUME_DB_USER` to its owner and `RESUME_DB_PASSWORD` to the password. The app creates its tables at startup.

For a non-Windows system, set `RESUME_FONT` and `RESUME_BOLD_FONT` to regular and bold TrueType font paths. The Windows defaults are Arial and Arial Bold.

```sh
npm --prefix web ci
npm --prefix web run build
mvn package
java -jar target/master-resume-0.1.0.jar
```

For frontend development, start the backend and run `npm --prefix web run dev`. Vite proxies API calls to port 8080.

## First application

1. Save your contact details, role, project and achievements. Separate skill tags with commas.
2. Choose **New application** and paste the posting. An identical URL reopens the existing record.
3. Review the highlighted skills. Select and reorder achievements within each section. **Preview PDF** shows the one-page document. Shorten the selection if it exceeds one page.
4. **Export PDF** saves a new version and starts the download. Each version keeps its own text, ordered bullet IDs and PDF bytes. Resume history lets you download it again.
5. Open the employer's page and submit manually. Choose the version you sent and the date, then select **Mark submitted**.

To verify persistence, restart the app, change an achievement and download the earlier version. Compare the two files with `Get-FileHash` in PowerShell.

## Reusable answers

Open an application and choose **Add answer** in **Saved answers**. Enter a question and the response you want to reuse. Saving records the review date. Use the pencil to revise an answer. Questions are shared across applications and matched for duplicates by case and whitespace normalization.

Select **Copy answer** and paste into the employer's form. The count shows how many distinct applications you copied that answer for in the app. Repeated copies for the same application count once. If your browser blocks clipboard access, select and copy the text manually.

### Optional Chrome extension

1. Start Master Resume on `http://127.0.0.1:8080` and save an answer using the wording of the form label.
2. Open `chrome://extensions`, enable Developer mode and select **Load unpacked**. Choose the project's `extension` folder.
3. On a public form at `job-boards.greenhouse.io` or `boards.greenhouse.io`, click the extension icon. Review the proposed answer and select **Fill field** for each field you want to fill.
4. Check the form and submit it yourself. Use manual copy for other portals, including LinkedIn.

The popup reads the local answer list and sends only the selected response to the form. It matches unique, empty, visible text inputs and text areas by label or aria-label, ignoring case and extra whitespace. The app's copy count tracks the **Copy answer** button. Extension fills are separate. The prototype was exercised on a simulated Greenhouse form.

## Interview guides

- [First milestone](output/pdf/interview/01-first-milestone.pdf) covers the local build, React workflow, Spring Boot API, PostgreSQL constraints, PDF version history and a five-minute demo.
- [Reusable answers](output/pdf/interview/02-reusable-answers.pdf) covers the shared answer library, concurrency checks, clipboard workflow, usage tracking and the Chrome extension prototype.
