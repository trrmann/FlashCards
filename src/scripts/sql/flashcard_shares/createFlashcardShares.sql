CREATE TABLE flashcards.flashcard_shares (
  share_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  recipient_id UUID NOT NULL,
  flashcard_id UUID NOT NULL REFERENCES flashcards.flashcards(flashcard_id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  recipient_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  shared_at TIMESTAMP NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMP,
  rejected_at TIMESTAMP,
  revoked_at TIMESTAMP,
  UNIQUE(owner_id, recipient_id, flashcard_id)
);
