# Security Specification: Chess Gamification Platform

## Data Invariants
1. A user can only write or modify their own profile doc inside `/play_users/{userId}` where `{userId}` matches `request.auth.uid`.
2. A user cannot increase their own points by editing their user profile directly or skip validation constraints (Role-Based Access and updates to points/badges must only occur in synch with corresponding event creation or restricted to specific logic pathways).
3. The `joinedAt` or `uid` of a profile must be completely immutable once written.
4. Users cannot create quizzes or guess-the-player challenges; they can only read them. Only specified admins can create or write quizzes/challenges.
5. Users can only register attempts (`/play_attempts/{attemptId}`) and player guesses (`/play_guess_logs/{id}`) where `userId` matches `request.auth.uid`.
6. Timestamps (`solvedAt`, `guessedAt`, `timestamp`) must match `request.time` exactly.
7. Attempts are restricted to one per day per quiz/challenge to prevent exploitation of scoring.

## The "Dirty Dozen" Threat Payloads
Here are the 12 attack vectors representing invalid state transitions:
1. **Direct Profile Points Injection**: User attempts to update `points` to `999999` directly in their user document.
2. **Identity Spoofing**: User tries to write a QuizAttempt with another user's `userId`.
3. **Quiz Injection Attack**: Standard user attempts to insert a new document under `/play_quizzes/`.
4. **Time Machine Attack**: User inserts a QuizAttempt with a pre-dated `solvedAt` or custom future date.
5. **Multiple Quiz Submissions**: User attempts to submit duplicate QuizAttempts for the same `quizId` on the same day.
6. **Negative Points Hijack**: User submits a guess log with a negative points payload.
7. **Badge Self-Granting**: User updates their public profile document with `badges = ['Quiz Master', 'Grandmaster Brain']` without earning them.
8. **Admin Privilege Escalation**: User writes of their UID to an admin registry or sets `role = 'admin'` in their profile.
9. **SQL/Junk String ID Poisoning**: Attacker tries to create a document with an ID consisting of large payloads, special paths, or nested path injection (`/` or `.` directory paths).
10. **Challenge Secret Extraction**: User queries full player challenges to look up original names without solving. (Requires backend name matching or clientside validation against hashed lowercase versions).
11. **Orphaned Logs Write**: User writes an activity log without a valid user ID or matching profile reference.
12. **Streak Counter Tampering**: User updates their streak directly to `365` days to satisfy achievement badge rules.

## Security Rules Strategy
We will implement safe, secure Firestore rules within `firestore.rules` checking ownership, types, matching authentications, and admin verification checks.

We will write direct checking mechanisms in `DRAFT_firestore.rules`, test, make sure they are secure, and then write `firestore.rules`.
