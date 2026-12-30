CREATE TABLE IF NOT EXISTS profile (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    revision bigint NOT NULL,
    content jsonb NOT NULL
);;;

CREATE TABLE IF NOT EXISTS application (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    url text NOT NULL UNIQUE,
    company text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    submitted_version bigint,
    applied_on date,
    CHECK ((submitted_version IS NULL) = (applied_on IS NULL))
);;;

CREATE TABLE IF NOT EXISTS resume_version (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    application_id bigint NOT NULL REFERENCES application(id),
    snapshot jsonb NOT NULL,
    pdf bytea NOT NULL,
    exported_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (application_id, id)
);;;

CREATE INDEX IF NOT EXISTS version_by_application ON resume_version (application_id, id DESC);;;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'application_submitted_version'
                   AND conrelid = 'application'::regclass) THEN
        ALTER TABLE application ADD CONSTRAINT application_submitted_version
            FOREIGN KEY (id, submitted_version) REFERENCES resume_version(application_id, id);
    END IF;
END $$;;;

CREATE TABLE IF NOT EXISTS saved_answer (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    question text NOT NULL CHECK (length(question) BETWEEN 1 AND 250),
    response text NOT NULL CHECK (length(response) BETWEEN 1 AND 4000),
    reviewed_at timestamptz NOT NULL DEFAULT now(),
    revision bigint NOT NULL DEFAULT 1
);;;

CREATE UNIQUE INDEX IF NOT EXISTS answer_question ON saved_answer (lower(question));;;

CREATE TABLE IF NOT EXISTS answer_use (
    answer_id bigint NOT NULL REFERENCES saved_answer(id),
    application_id bigint NOT NULL REFERENCES application(id),
    PRIMARY KEY (answer_id, application_id)
);;;
