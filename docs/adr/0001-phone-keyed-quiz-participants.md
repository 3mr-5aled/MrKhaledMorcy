# Phone-Keyed Quiz Participants Without Accounts or PINs

We model exam takers as a separate `QuizParticipant` entity keyed by normalized Egyptian mobile number (`01xxxxxxxxx`), distinct from Honor Roll `Student` records, with no NextAuth account or PIN required to take quizzes or view `/quizzes/results`.

## Considered Options

- **Option A (Chosen)**: Separate `QuizParticipant` keyed by normalized Egyptian phone number, no PIN/password.
- **Option B**: Require full student registration/login via NextAuth or a 4-digit PIN per phone number.
- **Option C**: Reuse the existing `Student` model (Honor Roll) for quiz attempts.

## Consequences

- Zero-friction mobile experience for preparatory and secondary students (no forgotten passwords or support overhead).
- `Student` remains strictly scoped to the public Honor Roll ("لوحة الشرف").
- Phone-only lookup on `/quizzes/results` trades strict privacy for convenience; sensitive answer keys remain protected by each quiz's `resultVisibility` setting (`IMMEDIATE_SCORE_ONLY` / `AFTER_MANUAL_RELEASE`).
