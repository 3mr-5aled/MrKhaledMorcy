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
An optional grouping inside a **Quiz** that holds a shared reading passage (with restricted rich-text formatting), dialogue, or stimulus image above its **Questions**.
_Avoid_: Group, Block, Part

**Question**:
An individual prompt within a **Quiz Section** supporting restricted rich-text formatting and single-choice, multiple-choice, short-answer, or essay responses.
_Avoid_: Item, Field

**Quiz Preview**:
An admin-only interactive simulation of a **Quiz** (draft, scheduled, published, or unsaved) that lets the teacher inspect formatting, viewport layouts, answer keys, and grading results without recording a **Quiz Attempt**.
_Avoid_: Test Attempt, Mock Run, Dry Submission

**Quiz Attempt**:
A single submitted sitting by a **Quiz Participant** on a **Quiz**, recording answers, scores, and feedback.
_Avoid_: Submission, Response, Entry

**Grading Status**:
The review state of a **Quiz Attempt**: automatically scored (`AUTO_GRADED`), awaiting manual essay/short-answer review (`PENDING_REVIEW`), or finalized (`GRADED`).
_Avoid_: Score Status, Review State

**Result Visibility**:
The teacher-configured rule controlling whether a **Quiz Participant** sees scores and model answers immediately, scores only, or nothing until manual release.
_Avoid_: Privacy Mode, Answer Lock

**Study Answer**:
A teacher-published solution resource (PDF, image gallery, YouTube video, or external link) organized by **Curriculum Placement**.
_Avoid_: Attempt Answer, Submission

**Curriculum Placement**:
The canonical location of a **Study Answer** or **Quiz** within the `Grade -> Unit -> Lesson` hierarchy.
_Avoid_: Category Path, Folder

**Live Session**:
A scheduled online lesson or revision with an external meeting link that opens 20 minutes before start time and closes when its duration ends.
_Avoid_: Meeting, Stream

**Session Code**:
A single-student access code tied to a **Live Session** that records attendance once and allows re-entry until the session finishes.
_Avoid_: Ticket, Voucher, Token

**Media Asset**:
A teacher-uploaded image or PDF belonging to a **Study Answer**, **Honor Roll Student**, or **Quiz**, tracked with optional thumbnail and version history.
_Avoid_: Blob, Upload Row

**Admin Connector**:
An OAuth-authorized external AI client linked to an admin account that manages platform content via MCP, logs every mutation under that admin's identity, and can be revoked independently.
_Avoid_: Bot, Plugin, Integration Key, API User
