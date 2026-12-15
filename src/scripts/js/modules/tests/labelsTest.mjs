/**
 * Renaming and removing class, lesson and category labels: only the caller's own cards change, and removing keeps them.
 */

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { flashCardsDb } from '../db/flashCardsDatabase.mjs';
import { entriesService } from '../auth/entriesService.mjs';
import { CardLabelChange } from '../domain/cardLabelChange.mjs';

/** Renaming and removing class, lesson and category labels: only the caller's own cards change. */
class LabelsTest {
  /**
   * Apply a label change to one user's cards.
   * @param {string} mine The user id.
   * @param {object} change A CardLabelChange.
   * @returns {Promise<number>} Cards changed.
   */
  static relabel(mine, change) {
    return entriesService.relabelFlashcards(mine, change);
  }

  static async run() {
    const target = flashCardsDb.config?.database ?? process.env.DB_PG_DATABASE ?? '';
    assert.match(target, /_local$/, 'a local scratch database only');
    await flashCardsDb.initializeSchema();
    const [mine, theirs] = [randomUUID(), randomUUID()];
    for (const [user, flashClass, lesson] of [
      [mine, 'Bio', 'One'],
      [mine, 'Chem', 'One'],
      [theirs, 'Bio', 'One'],
    ]) {
      await entriesService.createFlashcard(user, 'q', 'a', lesson, 'Facts', flashClass);
    }
    const inBio = { type: 'lesson', from: 'One', to: 'First', inClass: 'Bio' };
    assert.equal(
      await LabelsTest.relabel(mine, CardLabelChange.rename(inBio)),
      1,
      'only my card in that class'
    );
    assert.equal(
      await LabelsTest.relabel(
        mine,
        CardLabelChange.rename({ type: 'class', from: 'Bio', to: 'Biology' })
      ),
      1
    );
    assert.equal(
      await LabelsTest.relabel(mine, CardLabelChange.removal({ type: 'category', name: 'Facts' })),
      2
    );
    const cards = await entriesService.getUserFlashcards(mine);
    assert.equal(cards.length, 2, 'removing a label keeps the cards');
    assert.deepEqual(cards.map((card) => card.class).sort(), ['Biology', 'Chem']);
    assert.deepEqual(
      cards.map((card) => card.category),
      [null, null]
    );
    const others = await entriesService.getUserFlashcards(theirs);
    assert.deepEqual([others[0].class, others[0].category], ['Bio', 'Facts'], 'theirs untouched');
    for (const bad of [
      { type: 'deck', from: 'a', to: 'b' },
      { type: 'class', from: 'a', to: ' ' },
    ]) {
      assert.throws(() => CardLabelChange.rename(bad), { statusCode: 400 });
    }
    await flashCardsDb.close();
    console.log('✓ labels: rename and remove');
  }
}

await LabelsTest.run();
