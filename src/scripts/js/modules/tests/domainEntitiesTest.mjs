import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Card } from '../domain/card.mjs';
import { CardShare } from '../domain/cardShare.mjs';
import { ImportExportLog } from '../domain/importExportLog.mjs';
import { LeitnerProgress } from '../domain/leitnerProgress.mjs';
import { Lesson } from '../domain/lesson.mjs';
import { PracticeSession } from '../domain/practiceSession.mjs';
import { Quiz } from '../domain/quiz.mjs';

/** The domain classes match their tables column for column, and their rules read the stored state. */
class DomainEntitiesTest {
  static SQL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../sql');
  static ENTITIES = [
    Card,
    CardShare,
    ImportExportLog,
    LeitnerProgress,
    Lesson,
    PracticeSession,
    Quiz,
  ];

  /** The column names a table's create script declares. */
  static createdColumns(table) {
    const file = fs
      .readdirSync(path.join(DomainEntitiesTest.SQL, table))
      .find((n) => /^create/.test(n));
    const text = fs.readFileSync(path.join(DomainEntitiesTest.SQL, table, file), 'utf8');
    const body = text.slice(text.indexOf('(') + 1, text.lastIndexOf(');'));
    return body
      .split('\n')
      .map((line) => line.trim().match(/^([a-z_]+)\s+[A-Z]/)?.[1])
      .filter((name) => name && !['UNIQUE', 'PRIMARY'].includes(name));
  }

  static register() {
    test("each domain class declares exactly its table's columns", () => {
      for (const Entity of DomainEntitiesTest.ENTITIES) {
        const declared = Object.keys(Entity.COLUMNS).sort();
        const created = DomainEntitiesTest.createdColumns(Entity.TABLE).sort();
        assert.deepEqual(declared, created, Entity.name);
      }
    });

    test('a stored row comes back as the same API record', () => {
      const row = {
        log_id: '11111111-1111-4111-8111-111111111111',
        user_id: null,
        action: 'EXPORT',
        file_name: null,
        cards_processed: 4,
        status: 'completed',
        error_message: null,
        created_at: new Date('2026-12-19T10:00:00Z'),
        updated_at: new Date('2026-12-19T10:00:01Z'),
        service_account: 'flashcards/backup',
      };
      const log = ImportExportLog.fromRow(row);
      assert.deepEqual(log.toJSON(), {
        ...row,
        created_at: '2026-12-19T10:00:00.000Z',
        updated_at: '2026-12-19T10:00:01.000Z',
      });
      assert.equal(log.succeeded, true);
    });

    test('a card knows its owner, privacy and media', () => {
      const card = Card.fromRow({
        flashcard_id: '22222222-2222-4222-8222-222222222222',
        user_id: '33333333-3333-4333-8333-333333333333',
        created_by: '33333333-3333-4333-8333-333333333333',
        is_private: true,
        question_media_id: null,
        answer_media_id: '44444444-4444-4444-8444-444444444444',
      });
      assert.equal(card.isOwnedBy('33333333-3333-4333-8333-333333333333'), true);
      assert.equal(card.isOwnedBy('55555555-5555-4555-8555-555555555555'), false);
      assert.equal(card.isPrivate, true);
      assert.equal(card.hasMedia, true);
    });

    test('a share is active until it is revoked or rejected', () => {
      const base = { share_id: '66666666-6666-4666-8666-666666666666' };
      assert.equal(CardShare.fromRow({ ...base }).isActive, true);
      assert.equal(CardShare.fromRow({ ...base, accepted_at: new Date() }).isAccepted, true);
      assert.equal(CardShare.fromRow({ ...base, revoked_at: new Date() }).isActive, false);
      assert.equal(CardShare.fromRow({ ...base, rejected_at: new Date() }).isAccepted, false);
    });

    test('Leitner progress is due when its next review has come', () => {
      const progress = LeitnerProgress.fromRow({
        id: 1,
        current_box: 2,
        next_review: new Date('2026-12-19T00:00:00Z'),
      });
      assert.equal(progress.box, 2);
      assert.equal(progress.isDue(new Date('2026-12-20T00:00:00Z')), true);
      assert.equal(progress.isDue(new Date('2026-12-18T00:00:00Z')), false);
    });

    test('lessons, quizzes and practice answers read their stored state', () => {
      const user = '77777777-7777-4777-8777-777777777777';
      assert.equal(
        Lesson.fromRow({
          lesson_id: '88888888-8888-4888-8888-888888888888',
          user_id: user,
          name: 'A',
        }).isKeptBy(user),
        true
      );
      assert.equal(
        Quiz.fromRow({ quiz_id: '99999999-9999-4999-8999-999999999999', user_id: user }).isOwnedBy(
          user
        ),
        true
      );
      assert.equal(PracticeSession.fromRow({ id: 5, correct: true }).wasCorrect, true);
    });
  }
}

DomainEntitiesTest.register();
