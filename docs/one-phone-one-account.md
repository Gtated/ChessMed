# One phone number = one account (server change)

Goal: a phone number can verify only ONE ChessMed account. Applies to website and app (same endpoint).
Needs edits in the LIVE `server.ts` (the copy that has `/api/verify/phone/confirm` and `/api/account/delete`).
No app or website UI change is needed: the verify screen already shows the server's `error` text.

## 1. In `POST /api/verify/phone/confirm`

The endpoint already verifies the caller's ID token (`uid`) and the `phoneIdToken` from the SMS step.
Right AFTER it has the verified phone number (e.g. `const phone = decodedPhone.phone_number;`) and
BEFORE it sets the `phoneVerified` custom claim, add:

```ts
// One phone number may verify only one account.
const phoneRef = db.collection('phone_numbers').doc(phone); // doc id = E.164 number, e.g. +919876543210
try {
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(phoneRef);
    const ownerUid = snap.exists ? (snap.data() as any).uid : null;
    if (ownerUid && ownerUid !== uid) {
      // Free the slot if the old owner's account no longer exists.
      let ownerExists = true;
      try { await admin.auth().getUser(ownerUid); } catch { ownerExists = false; }
      if (ownerExists) throw Object.assign(new Error('PHONE_TAKEN'), { status: 409 });
    }
    tx.set(phoneRef, { uid, verifiedAt: admin.firestore.FieldValue.serverTimestamp() });
  });
} catch (e: any) {
  if (e?.message === 'PHONE_TAKEN') {
    return res.status(409).json({
      error: 'This phone number is already linked to another ChessMed account. Please use a different number.',
    });
  }
  throw e;
}
```

Use the server's existing names for the Firestore handle (`db` / `fDb`) and the admin SDK (`admin`).
`phone_numbers` is read/written only by the server (admin SDK), so `firestore.rules` should deny client access
(the default deny is enough if there is no wildcard rule allowing it).

Also: after the SMS step, delete the temporary phone user from the `phone-verify` sign-in
(`await admin.auth().deleteUser(decodedPhone.uid)`) if the endpoint doesn't already, so the phone user
itself doesn't block anything.

## 2. In `POST /api/account/delete`

Before deleting the auth user, free the number so it can be used again:

```ts
const owned = await db.collection('phone_numbers').where('uid', '==', uid).get();
await Promise.all(owned.docs.map((d) => d.ref.delete()));
```

## 3. Accounts that already share a number

Accounts verified before this change keep working. To see the duplicates, list users with the
`phoneVerified` claim and group them by their verified phone (if the server stored it, e.g. in
`play_users/{uid}.verifiedPhone`). Decide case by case; nothing is removed automatically.

## Test
1. Account A verifies +91XXXXXXXXXX -> "You're all set!".
2. Account B tries the same number -> "This phone number is already linked to another ChessMed account..."
3. Delete account A -> account B can now verify that number.
