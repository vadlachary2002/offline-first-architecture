# Conflict resolution (LWW vs CRDT vs OT)

## The problem

Two people — or your own laptop and phone — edit the **same task while both offline**.
Both reconnect. There are now two versions of the truth. Which wins, and who decides?

## The solution (three families)

| Approach | One line | Best for | Age |
|---|---|---|---|
| **LWW** (Last-Write-Wins) | latest timestamp wins; the other edit is dropped | structured fields (status, title) | simple, common |
| **CRDT** | a data structure that *merges* both edits, no data lost | collaborative text, lists, counters | modern |
| **OT** (Operational Transform) | transform one edit against the other to keep them consistent | collaborative text (Google Docs) | older, complex |

They're not strictly "old vs new" — they solve **different granularities**. LWW is fine
when an edit replaces a whole field. CRDT/OT exist for when you *can't* throw away either
edit (two people typing in the same paragraph). Real apps commonly use **LWW for records +
a CRDT only for rich-text fields**.

## Alternatives & packages

- **LWW (what we use)** — nothing extra; just a timestamp per row.
- **CRDT** — **Yjs** (the dominant one) or **Automerge**; pair with any transport.
- **OT** — mostly legacy; ShareDB is one implementation.
- **Manual / app-defined** — return a 409 and let the user pick ("keep mine / keep theirs").

## What it internally depends on

- **LWW** depends on a comparable "edited at" value on every row (`updatedAt`). Its weakness
  is **clock skew** — two devices' clocks can disagree. Stricter systems use server-assigned
  versions or **vector/Lamport clocks** instead of wall-clock time.
- **CRDT** depends on carrying extra metadata (per-character IDs, causal history) so any two
  copies can merge deterministically — which is why CRDT documents are bigger than the text
  they hold.

## How it's implemented here

Row-level **LWW**, decided on the server (`../../service/docs/02-idempotency-and-conflicts.md`):

```ts
if (existing.updatedAt > incomingUpdatedAt) {
  return { status: 'conflict', serverRow: existing };  // your edit was older → server wins
}
```

The client reconciles by trusting the server's answer — in `pushQueue`
(`src/sync/syncEngine.ts`) every returned `serverRow` is written straight back into
IndexedDB, so a losing device's local copy is corrected on the next sync.

## More

- **See it happen:** open the app in **two browser tabs**. Tick "Simulate offline" in both.
  Edit the *same* task's title differently in each. Untick both. The later edit wins in both
  tabs; the earlier one is overwritten. That's LWW.
- LWW's honest downside: the losing edit is **silently gone**. That's an acceptable trade for
  a task's status; it is *not* acceptable for a shared document — which is exactly why CRDTs
  exist.
