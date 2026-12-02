import { getFirestoreDb } from '@/lib/firebase/server'

import type { CollectionReference, Firestore } from 'firebase-admin/firestore'

const BATCH_SIZE = 400

async function chunkedDeleteAll(
  db: Firestore,
  collectionRef: CollectionReference
): Promise<number> {
  let deleted = 0
  for (;;) {
    const snap = await collectionRef.limit(BATCH_SIZE).get()
    if (snap.empty) break
    const batch = db.batch()
    for (const doc of snap.docs) batch.delete(doc.ref)
    await batch.commit()
    deleted += snap.size
    if (snap.size < BATCH_SIZE) break
  }
  return deleted
}

export interface InfiniteResetResult {
  deletedDocs: number
}

/**
 * Wipes a user's trivia stats: lifetime aggregate, all run docs (including
 * any in-progress run), per-category medal counters, and custom-topic medal
 * counters. Leaves `seenQuestions` intact so the no-repeat filter still
 * works, and leaves the `aiQuestions/{qid}/answeredBy` analytics breadcrumb
 * alone.
 */
export async function resetInfiniteStats(uid: string): Promise<InfiniteResetResult> {
  const db = getFirestoreDb()
  let deletedDocs = 0

  const aggregateRef = db.doc(`users/${uid}/triviaStats/aggregate`)
  const aggregateSnap = await aggregateRef.get()
  if (aggregateSnap.exists) {
    await aggregateRef.delete()
    deletedDocs += 1
  }

  deletedDocs += await chunkedDeleteAll(db, db.collection(`users/${uid}/triviaInfinite`))
  deletedDocs += await chunkedDeleteAll(db, db.collection(`users/${uid}/triviaCategoryStats`))
  deletedDocs += await chunkedDeleteAll(db, db.collection(`users/${uid}/triviaCustomCategoryStats`))

  return { deletedDocs }
}
