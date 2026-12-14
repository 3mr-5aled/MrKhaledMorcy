# Mr. Khaled Morcy Educational Platform

Domain vocabulary for the educational platform, distinguishing Honor Roll recognition from interactive quizzes and student progress tracking.

## Language

**Honor Roll Student**:
A high-achieving student featured on the public Honor Roll ("لوحة الشرف") with a test score, rank position, and optional photo.
_Avoid_: Quiz Student, Participant, Exam Taker

**Quiz Participant**:
A student identified by a normalized Egyptian mobile phone number who takes a **Quiz** and accumulates **Quiz Attempts** for progress tracking.
_Avoid_: Student Account, User, Respondent, Honor Roll Student

**Quiz**:
An assessment organized under a grade, unit, or lesson, operating either as an interactive **Native Quiz** or a legacy **Google Form Quiz**.
_Avoid_: Exam only, Test only

**Quiz Section**:
An optional grouping inside a **Quiz** that holds a shared reading passage, dialogue, or stimulus image above its **Questions**.
_Avoid_: Group, Block, Part

**Question**:
An individual prompt within a **Quiz Section** supporting single-choice, multiple-choice, short-answer, or essay responses.
_Avoid_: Item, Field

**Quiz Attempt**:
A single submitted sitting by a **Quiz Participant** on a **Quiz**, recording answers, scores, and feedback.
_Avoid_: Submission, Response, Entry

**Grading Status**:
The review state of a **Quiz Attempt**: automatically scored (`AUTO_GRADED`), awaiting manual essay/short-answer review (`PENDING_REVIEW`), or finalized (`GRADED`).
_Avoid_: Score Status, Review State

**Result Visibility**:
The teacher-configured rule controlling whether a **Quiz Participant** sees scores and model answers immediately, scores only, or nothing until manual release.
_Avoid_: Privacy Mode, Answer Lock
