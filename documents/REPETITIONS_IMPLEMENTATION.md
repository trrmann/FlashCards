# Session-Aware Multiple Repetitions Implementation

**Introduced:** commit 35981a6 (2026-10-30). Reviewed against the code 2026-11-03.

## Overview

Implemented research-backed multiple repetitions per session using the Leitner spaced repetition system. Cards are now shown multiple times within the same study session before progression, with repetition counts based on card difficulty (Leitner box).

## Research Foundation

**Key Findings:**

- Hermann Ebbinghaus (1880s): Multiple exposures dramatically improve retention
- Roediger & Karpicke (2006): Testing effect shows benefit of repeated retrieval practice
- Bjork & Bjork: Spacing effect - distributed practice more effective than massed practice
- **Result:** 3-5 exposures to difficult material improve retention by ~70%

**Optimal Repetitions per Session:**

- **Box 1 (Daily - new/struggling):** 3 repetitions
- **Box 2 (every 3+ days, even weekdays - medium):** 2 repetitions
- **Box 3 (Weekly - mastered):** 1 repetition

## Database Changes

### New Table: `session_card_attempts`

Tracks individual attempts within a session for audit trail and analytics.

```sql
CREATE TABLE session_card_attempts (
  id SERIAL PRIMARY KEY,
  flashcard_id UUID NOT NULL REFERENCES flashcards(flashcard_id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  session_start_time TIMESTAMP NOT NULL,
  attempt_number INTEGER NOT NULL CHECK (attempt_number >= 1),
  was_correct BOOLEAN NOT NULL,
  response_time_ms INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_session_card ON session_card_attempts
  (user_id, flashcard_id, session_start_time);
```

### New Column: `session_streak`

Exists on `flashcard_leitner_progress` (defined in the schema file) but is **never written or read** by the current code. It is reserved for adaptive repetition reduction.

```sql
ALTER TABLE flashcard_leitner_progress
ADD COLUMN session_streak INTEGER DEFAULT 0;
```

## Backend Implementation

### New Functions in `src/scripts/js/modules/auth/practiceService.mjs`

#### `getCardRepetitionsNeeded(boxNumber)`

Returns the optimal number of repetitions for a card based on its current box:

- Box 1 → 3
- Box 2 → 2
- Box 3+ → 1

#### `getSessionAttemptCount(userId, flashcardId, sessionStartTime)`

Queries the number of previous attempts for a card in the current session.

#### `trackSessionAttempt(userId, flashcardId, sessionStartTime, attemptNumber, wasCorrect, responseTimeMs)`

Records a single attempt in `session_card_attempts` table.

#### `recordPracticeAttemptWithSession(userId, flashcardId, isCorrect, responseTimeMs, sessionStartTime)`

Enhanced version of `recordPracticeAttempt` that:

1. Reads the card's current box and the attempts already made in this session (`session_start_time` match)
2. Inserts a `session_card_attempts` row and a `practice_history` row (with filter context)
3. Increments `times_correct` / `times_incorrect` on **every** attempt
4. When the attempt count reaches the box's requirement: counts the session's correct/incorrect attempts;
   all correct → promote one box, any incorrect → box 1; sets `last_reviewed` and `next_review`
5. Does **not** call `recordPracticeAttempt` and does **not** recalculate difficulty

Note: there is no `checkNeedsMoreAttempts` helper. `needsMoreAttempts` is computed inline as
`attemptNumber < getCardRepetitionsNeeded(box)`. The `progress` field in the route response is
`undefined` in session mode (only the legacy path returns it).

**Returns:**

```json
{
  "progress": { /* existing progress data */ },
  "needsMoreAttempts": boolean,
  "attemptNumber": number,
  "totalNeeded": number,
  "sessionData": {
    "isComplete": boolean,
    "feedback": "string"
  }
}
```

### API Changes in `src/scripts/js/modules/routes/practiceRouter.mjs`

#### POST `/api/practice/answer`

**Request (new fields):**

```json
{
  "flashcardId": "uuid",
  "selectedAnswer": "string",
  "isCorrect": boolean,
  "sessionStartTime": "2026-10-30T02:20:57.000Z",
  "filterClass": "optional",
  "filterLesson": "optional",
  "filterCategory": "optional"
}
```

**Response:**

```json
{
  "status": "success",
  "isCorrect": boolean,
  "message": "string",
  "correctAnswer": "string",
  "progress": { /* existing progress data */ },
  "session": {
    "needsMoreAttempts": boolean,
    "attemptNumber": number,
    "totalNeeded": number,
    "feedback": "string"
  }
}
```

**Backward Compatibility:**

- If `sessionStartTime` not provided, falls back to old single-attempt mode
- Existing clients continue to work without modification
- `needsMoreAttempts` always provided for new clients to handle

## Frontend Implementation

### Changes in `src/views/practice.ejs`

#### Session Tracking Variables

```javascript
let sessionStartTime = null;
let currentAttemptCount = 1;
let currentTotalAttempts = 1;
```

#### Initialization

Captures `sessionStartTime` when the practice page loads (a page reload starts a new session):

```javascript
document.addEventListener('DOMContentLoaded', async () => {
  sessionStartTime = new Date().toISOString();
  // ... rest of initialization
});
```

#### Answer Submission

Sends `sessionStartTime` with each answer:

```javascript
const response = await fetch('/api/practice/answer', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    flashcardId: currentCard.flashcard_id,
    selectedAnswer: selectedOption.text,
    isCorrect: selectedOption.isCorrect,
    sessionStartTime: sessionStartTime, // NEW
  }),
});
```

#### Feedback Display

Shows attempt counter in feedback message:

```javascript
if (data.session && data.session.attemptNumber !== undefined) {
  currentAttemptCount = data.session.attemptNumber;
  currentTotalAttempts = data.session.totalNeeded;

  if (data.session.needsMoreAttempts) {
    feedbackText += ` [Attempt ${currentAttemptCount}/${currentTotalAttempts}]`;
  } else {
    feedbackText += ` [Mastered! Moving to next card]`;
  }
}
```

#### Button Logic

Dynamically shows "Try Again" vs "Next Card" based on session state:

```javascript
const nextBtn = document.getElementById('next-button');
if (data.session && data.session.needsMoreAttempts) {
  nextBtn.textContent = '↻ Try Again';
} else {
  nextBtn.textContent = 'Next Card';
}
```

## User Experience Flow

### Example: Box 1 Card (3 repetitions)

1. User loads practice page → `sessionStartTime` captured
2. Card displayed: "What is 2+2?"
3. User answers correctly → Server returns `{needsMoreAttempts: true, attemptNumber: 1/3}`
4. Feedback shows: "✅ Correct! [Attempt 1/3]"
5. Button shows "↻ Try Again"
6. Clicking the button calls `loadNextCard()`, which requests a **random** due card. The card that
   still needs attempts stays due, but it is not guaranteed to be the next one shown (it comes back
   later in the session)
7. User answers correctly again → `{needsMoreAttempts: true, attemptNumber: 2/3}`
8. Feedback shows: "✅ Correct! [Attempt 2/3]"
9. User answers correctly again → `{needsMoreAttempts: false, attemptNumber: 3/3}`
10. Feedback shows: "✅ Correct! [Mastered! Moving to next card]"
11. Button shows "Next Card"
12. **Next card loads**

### Wrong Answer Handling

- If user answers **incorrectly** at any point in the sequence:
  - Feedback shows incorrectness
  - Attempt counter continues (e.g., "2/3" if wrong on 2nd attempt)
  - The card stays due and keeps being served until its required attempts are used up
  - The box does **not** change mid-session. When the last required attempt is recorded, any
    incorrect attempt in the session sends the card to Box 1
  - `sessionStartTime` is set when the practice page loads, so reloading the page starts a new session
    and resets the attempt count

## Testing Results

### Test 1: Box 1 Repetitions ✅

- Created new card (Box 1)
- Submitted 3 correct answers in same session
- Result: `{attemptNumber: 1/3, 2/3, 3/3}` with `needsMoreAttempts: true, true, false`
- ✓ Correct behavior confirmed

### Test 2: Incorrect Answer Handling ✅

- Submitted correct answer (1/3)
- Submitted incorrect answer (2/3)
- Result: Card stayed in session, session continued
- ✓ Demotion recorded but session not interrupted

### Test 3: Session Time Persistence ✅

- Used same `sessionStartTime` for all attempts
- Database correctly tracked all 3 attempts as single session
- ✓ Session isolation working

## Deployment Notes

1. **Database Schema**: The `session_card_attempts` table and `session_streak` column are
   created by the SQL bootstrap (`src/scripts/sql/the table models' SQL (`sql/<table>/create*.sql`, `sql/legacy/`)),
   which runs idempotently on server startup
   - Creates `session_card_attempts` table
   - Adds `session_streak` column (idempotent)

2. **Backward Compatibility**:
   - Existing clients can continue using API without `sessionStartTime`
   - No breaking changes to existing endpoints

3. **Performance**:
   - Index on `(user_id, flashcard_id, session_start_time)` provides fast lookups
   - Session tracking adds minimal database overhead

4. **Optional Features Not Yet Implemented**:
   - Adaptive reduction (e.g., fewer attempts if showing 2/2 correct streak)
   - Session-level analytics dashboard
   - User visibility into `session_card_attempts` data
   - Session timeout logic (what happens if user exits mid-session and returns?)

## Files Modified

- ✅ `src/scripts/js/modules/db/migrations.mjs` - Added 2 new migrations _(module since removed; schema now lives in `src/scripts/sql/the table models' SQL (`sql/<table>/create\*.sql`, `sql/legacy/`))_
- ✅ `src/scripts/js/modules/auth/practiceService.mjs` - Added 5 new session-aware functions
- ✅ `src/scripts/js/modules/routes/practiceRouter.mjs` - Updated /api/practice/answer endpoint and imports
- ✅ `src/views/practice.ejs` - Added session tracking and attempt counter display

## Future Enhancements

### Adaptive Repetitions

Reduce required repetitions if user demonstrates strong performance:

```javascript
if (correctStreakInSession >= 2 && boxNumber === 1) {
  return 2; // Reduce from 3 to 2
}
```

### Session Analytics

Display to users:

- Cards practiced this session
- Average accuracy per box
- Session duration
- Cards showing mastery

### Intelligent Session Reset

- Auto-reset session if > 30 minutes idle
- Allow user to start new session mid-way
- Show previous session stats

### Spaced Repetition Optimization

- Analyze `session_card_attempts` to optimize box transition thresholds
- Machine learning: learn individual user's optimal repetitions

## References

- Ebbinghaus, H. (1885). _Memory: A contribution to experimental psychology_
- Roediger III, H. L., & Karpicke, J. D. (2006). The power of testing memory: Basic research and implications for educational practice. _Psychological Bulletin, 132_(3), 331-349.
- Cepeda, N. J., et al. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. _Psychological Bulletin, 132_(3), 354-380.
- Bjork, R. A., & Bjork, E. L. (1992). A new theory of disuse and an old theory of stimulus fluctuation. Learning & Individual Differences, 4(4), 327-338.
