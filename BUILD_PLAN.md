# Master Resume.ai

## First release

Use a job you already found to prepare a tailored resume, reuse answers and track the application. Run locally with Spring Boot, PostgreSQL and a single React screen. Start with one PDF template and a manual review step.

## First weekend

1. Enter your contact details, one role, one project and a few achievement bullets. Give each bullet a stable ID and editable skill tags.
2. Paste a job description and its URL. Save the company and role. Reopen the existing application if the URL is already saved.
3. Highlight matching skill tags and let yourself select and reorder bullets. Preview the resume and export a searchable PDF. Save a snapshot of the exact content and order for each export.
4. Open the employer’s form, submit it yourself and mark the application as submitted. Record the date and the resume version you sent.

The first milestone passes when you can restart the app, edit a master bullet and still retrieve the original PDF for that application.

## Next two increments

**Reusable answers.** Save approved answers to common questions and add copy buttons beside the application. Track which fields you repeatedly fill. Use those fields to test a Chrome extension on the portal you encounter most often. Leave unfamiliar fields for review.

**Job description parsing.** Add a Python FastAPI endpoint with a LangChain prompt and validated structured output. Extract required skills, preferred skills, location and experience requirements. Show the original text behind each requirement. Flag requirements without a matching profile entry for review. Cache by description content and prompt version. Keep manual selection available when parsing fails.

## Minimal data model

| Record | What to keep |
| --- | --- |
| Profile | Contact details, education, roles and projects |
| Bullet | Parent role or project, original text and skill tags |
| Application | Job URL, company, title, description, status, submission date and submitted resume version |
| Resume version | Application ID, ordered source bullet IDs, rendered text, PDF and export time |
| Saved answer | Question, approved response and last review date |

## Decide what to automate next

Time a few applications with your current process. For the first ten using the tool, record minutes spent finding jobs, preparing resumes and filling forms separately. Compare median times and check each exported resume against your original experience.

If searching takes the most time, start with a small list of target employers and one public job board integration. If editing takes the most time, add source-linked rewrite suggestions with a before-and-after review. If form entry dominates, expand the extension to the next most common portal.

Keep outreach, interview coaching and hosted accounts for later releases. Track replies and interviews per ten submissions as outcomes arrive.
