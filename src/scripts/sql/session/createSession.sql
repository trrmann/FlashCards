CREATE TABLE flashcards.session (
  sid VARCHAR NOT NULL PRIMARY KEY,
  sess JSON NOT NULL,
  expire TIMESTAMP NOT NULL
);

CREATE INDEX "IDX_flashcards_session_expire" ON flashcards.session (expire);
