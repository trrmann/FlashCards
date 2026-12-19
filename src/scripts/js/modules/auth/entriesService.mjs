/**
 * Entries/Flashcards Service Module
 * Handles flashcard CRUD operations and sharing
 */

import { flashCardsDb } from '../db/flashCardsDatabase.mjs';
import { FlashCardsTables } from '../db/flashCardsTables.mjs';
import { FlashcardsModel } from '../models/flashcardsModel.mjs';
import { FlashcardSharesModel } from '../models/flashcardSharesModel.mjs';
import { PublicCardRemovalsModel } from '../models/publicCardRemovalsModel.mjs';
import { FlashcardOptionsModel } from '../models/flashcardOptionsModel.mjs';
import { MediaModel } from '../models/mediaModel.mjs';

/** Flashcards, their options and media, and sharing. */
class EntriesService {
  /** Each statement's table and file: every statement lives in its table model's folder. */
  static QUERY_FILES = {
    insert_flashcard: ['flashcards', 'insertFlashcard'],
    select_user_flashcards: ['flashcards', 'selectUserFlashcards'],
    select_flashcard_by_question: ['flashcards', 'selectFlashcardByQuestion'],
    select_user_flashcards_filtered_template: [
      'flashcards',
      'selectUserFlashcardsFilteredTemplate',
    ],
    select_flashcard_with_access: ['flashcards', 'selectFlashcardWithAccess'],
    select_flashcard_owner: ['flashcards', 'selectFlashcardOwner'],
    update_flashcard_template: ['flashcards', 'updateFlashcardTemplate'],
    delete_flashcard: ['flashcards', 'deleteFlashcard'],
    upsert_flashcard_share: ['flashcard_shares', 'upsertFlashcardShare'],
    revoke_flashcard_share: ['flashcard_shares', 'revokeFlashcardShare'],
    accept_flashcard_share: ['flashcard_shares', 'acceptFlashcardShare'],
    reject_flashcard_share: ['flashcard_shares', 'rejectFlashcardShare'],
    select_pending_shares: ['flashcard_shares', 'selectPendingShares'],
    select_accepted_shares: ['flashcard_shares', 'selectAcceptedShares'],
    select_owned_shares: ['flashcard_shares', 'selectOwnedShares'],
    select_distinct_classes: ['flashcards', 'selectDistinctClasses'],
    select_distinct_lessons: ['flashcards', 'selectDistinctLessons'],
    select_distinct_categories: ['flashcards', 'selectDistinctCategories'],
    select_distinct_lessons_for_class: ['flashcards', 'selectDistinctLessonsForClass'],
    select_public_cards_for_user: ['flashcards', 'selectPublicCardsForUser'],
    insert_public_card_removal: ['public_card_removals', 'insertPublicCardRemoval'],
    delete_public_card_removal: ['public_card_removals', 'deletePublicCardRemoval'],
    select_removed_public_cards: ['public_card_removals', 'selectRemovedPublicCards'],
    update_flashcards_visibility_batch: ['flashcards', 'updateFlashcardsVisibilityBatch'],
    insert_public_card_removals_batch: ['public_card_removals', 'insertPublicCardRemovalsBatch'],
    delete_public_card_removals_batch: ['public_card_removals', 'deletePublicCardRemovalsBatch'],
    select_flashcard_options: ['flashcard_options', 'selectFlashcardOptions'],
    insert_flashcard_option: ['flashcard_options', 'insertFlashcardOption'],
    delete_flashcard_options: ['flashcard_options', 'deleteFlashcardOptions'],
    select_options_for_cards: ['flashcard_options', 'selectOptionsForCards'],
    select_storage_usage: ['media', 'selectStorageUsage'],
    insert_media: ['media', 'insertMedia'],
    select_media: ['media', 'selectMedia'],
    select_media_by_ids: ['media', 'selectMediaByIds'],
    delete_unreferenced_media: ['media', 'deleteUnreferencedMedia'],
  };

  /** The statements by name, read through the table models. */
  static queries = EntriesService.statements();

  /** Read every named statement from its table model's SQL folder. */
  static statements() {
    const tables = new FlashCardsTables(flashCardsDb);
    const models = {
      flashcards: tables.model(FlashcardsModel),
      flashcard_shares: tables.model(FlashcardSharesModel),
      public_card_removals: tables.model(PublicCardRemovalsModel),
      flashcard_options: tables.model(FlashcardOptionsModel),
      media: tables.model(MediaModel),
    };
    return Object.fromEntries(
      Object.entries(EntriesService.QUERY_FILES).map(([name, [table, file]]) => [
        name,
        models[table].sql(file),
      ])
    );
  }

  /** One statement per label type (CardLabelChange). */
  static relabelStatements = Object.fromEntries(
    ['Class', 'Lesson', 'Category'].map((name) => [
      name.toLowerCase(),
      flashCardsDb.constructor.loadStatement(
        `flashcards/relabelFlashcards${name}.sql`,
        flashCardsDb.constructor.sqlRoot
      ),
    ])
  );

  /** `identityService`: the identity gateway (owners' names); the Server sets it on the shared instance. */
  constructor(database = flashCardsDb, identityService = null) {
    this.database = database;
    this.identityService = identityService;
  }

  /**
   * Add username/full_name for the user in `idColumn` to each row, looked up
   * through the IAM service (app SQL never joins IAM tables, CODING_STANDARDS 0.8).
   */
  async attachUserNames(rows, idColumn) {
    const summaries = await this.identityService.getUserSummaries(rows.map((row) => row[idColumn]));
    return rows.map((row) => ({
      ...row,
      username: summaries.get(row[idColumn])?.username ?? null,
      full_name: summaries.get(row[idColumn])?.full_name ?? null,
    }));
  }

  /**
   * Create a new flashcard entry
   * @param {string} userId - User ID who owns the entry
   * @param {string} question - Question text
   * @param {string} answer - Answer text
   * @param {string} lesson - Lesson (optional)
   * @param {string} category - Category (optional)
   * @param {string} flashClass - Class this belongs to (optional)
   * @returns {Promise<object>} Created flashcard
   */
  static QUESTION_TYPES = ['standard', 'true_false', 'multiple_choice', 'audio'];

  static BLOCK_FORMS = ['text', 'image', 'text_tts', 'audio'];

  static ANSWER_MODES = ['choice', 'listen'];

  /**
   * Store a media payload (data URL) and return its id.
   */
  async createMedia(userId, kind, data) {
    const result = await this.database.query(this.constructor.queries.insert_media, [
      userId,
      kind,
      data,
    ]);
    return result.rows[0].media_id;
  }

  /** One media item by id, or null. */
  async getMedia(mediaId) {
    const result = await this.database.query(this.constructor.queries.select_media, [mediaId]);
    return result.rows[0] || null;
  }

  /**
   * Resolve a block descriptor {form, media} into [form, mediaId], storing
   * new media as needed. Media kind derives from the form.
   */
  async resolveBlock(userId, block) {
    const form = this.constructor.BLOCK_FORMS.includes(block?.form) ? block.form : 'text';
    let mediaId = null;
    if ((form === 'image' || form === 'audio') && block?.media) {
      mediaId = await this.createMedia(userId, form === 'image' ? 'image' : 'audio', block.media);
    }
    return [form, mediaId];
  }

  /**
   * Current storage usage for a user's cards (text + media bytes).
   */
  async getStorageUsage(userId) {
    const result = await this.database.query(this.constructor.queries.select_storage_usage, [
      userId,
    ]);
    return parseInt(result.rows[0].used_bytes) || 0;
  }

  /**
   * Rename or remove a label on the user's own cards.
   * @param {string} userId
   * @param {import('../domain/cardLabelChange.mjs').CardLabelChange} change
   * @returns {Promise<number>} How many cards changed
   */
  async relabelFlashcards(userId, change) {
    const result = await this.database.query(this.constructor.relabelStatements[change.type], [
      userId,
      ...change.values,
    ]);
    return result.rows.length;
  }

  async createFlashcard(
    userId,
    question,
    answer,
    lesson = null,
    category = null,
    flashClass = null,
    extras = {}
  ) {
    const questionType = this.constructor.QUESTION_TYPES.includes(extras.questionType)
      ? extras.questionType
      : 'standard';
    const answerMode = this.constructor.ANSWER_MODES.includes(extras.answerMode)
      ? extras.answerMode
      : 'choice';
    const lang = String(extras.lang || 'en-US').slice(0, 16);
    const answerLang = extras.answerLang ? String(extras.answerLang).slice(0, 16) : null;

    if (Array.isArray(extras.options)) {
      this.validateOptionForms(extras.options);
    }

    const [questionForm, questionMediaId] = await this.resolveBlock(userId, extras.questionBlock);
    const [answerForm, answerMediaId] = await this.resolveBlock(userId, extras.answerBlock);

    const result = await this.database.query(this.constructor.queries.insert_flashcard, [
      userId,
      question,
      answer,
      userId,
      lesson,
      category,
      flashClass,
      questionType,
      lang,
      answerLang,
      answerMode,
      questionForm,
      questionMediaId,
      answerForm,
      answerMediaId,
    ]);

    const card = result.rows[0];

    if (Array.isArray(extras.options) && extras.options.length > 0) {
      await this.replaceFlashcardOptions(card.flashcard_id, extras.options, userId);
    }

    return card;
  }

  /**
   * Answer options must be homogeneous: all text(-like) or all images, never
   * a mix, so practice and quiz displays are consistent. Returns the usable
   * (non-empty) options; throws a 400-flagged error on a mixed set.
   */
  validateOptionForms(options) {
    const usable = (options || []).filter((option) => {
      const text = String(option?.text ?? '').trim();
      const hasMedia = option?.form && option.form !== 'text' && option.media;
      return text || hasMedia;
    });
    const hasImage = usable.some((option) => option.form === 'image' && option.media);
    const hasNonImage = usable.some((option) => !(option.form === 'image' && option.media));
    if (hasImage && hasNonImage) {
      const error = new Error('Answer options must be all text or all images, not a mix');
      error.statusCode = 400;
      throw error;
    }
    return usable;
  }

  /**
   * Replace the authored options for a flashcard (used by multiple_choice,
   * true_false, and audio question types).
   */
  async replaceFlashcardOptions(flashcardId, options, userId = null) {
    const usable = this.validateOptionForms(options);
    await this.database.query(this.constructor.queries.delete_flashcard_options, [flashcardId]);
    let order = 0;
    for (const option of usable) {
      const text = String(option.text ?? '').trim();
      const [optionForm, optionMediaId] =
        userId && option?.form ? await this.resolveBlock(userId, option) : ['text', null];
      await this.database.query(this.constructor.queries.insert_flashcard_option, [
        flashcardId,
        text,
        Boolean(option.isCorrect),
        order,
        optionForm,
        optionMediaId,
      ]);
      order += 1;
    }
    if (userId) {
      await this.cleanupUnreferencedMedia(userId);
    }
  }

  /**
   * Media rows (with data) for a set of ids owned by the user.
   */
  async getMediaByIds(userId, mediaIds) {
    if (!mediaIds || mediaIds.length === 0) {
      return [];
    }
    const result = await this.database.query(this.constructor.queries.select_media_by_ids, [
      userId,
      mediaIds,
    ]);
    return result.rows;
  }

  /**
   * Remove media rows no longer referenced by any card or option
   * (option/media replacement and card deletion leave orphans otherwise,
   * which would count against the user's storage quota).
   */
  async cleanupUnreferencedMedia(userId) {
    await this.database.query(this.constructor.queries.delete_unreferenced_media, [userId]);
  }

  /** The options of one flashcard. */
  async getFlashcardOptions(flashcardId) {
    const result = await this.database.query(this.constructor.queries.select_flashcard_options, [
      flashcardId,
    ]);
    return result.rows;
  }

  /** The options of several flashcards in one query. */
  async getOptionsForCards(flashcardIds) {
    const result = await this.database.query(this.constructor.queries.select_options_for_cards, [
      flashcardIds,
    ]);
    const map = new Map();
    for (const row of result.rows) {
      if (!map.has(row.flashcard_id)) {
        map.set(row.flashcard_id, []);
      }
      map.get(row.flashcard_id).push(row);
    }
    return map;
  }

  /**
   * Get user's own flashcards
   * @param {string} userId - User ID
   * @returns {Promise<array>} Array of flashcards
   */
  async getUserFlashcards(userId) {
    const result = await this.database.query(this.constructor.queries.select_user_flashcards, [
      userId,
    ]);

    return result.rows;
  }

  /**
   * Get a flashcard by question text (for duplicate detection during import)
   * @param {string} userId - User ID who owns the flashcard
   * @param {string} question - Question text to search for
   * @returns {Promise<object>} Flashcard object or null
   */
  async getFlashcardByQuestion(userId, question) {
    const result = await this.database.query(
      this.constructor.queries.select_flashcard_by_question,
      [userId, question]
    );

    return result.rows[0] || null;
  }

  /**
   * Get user's flashcards filtered by class, lesson, and/or category
   * @param {string} userId - User ID
   * @param {object} filters - { class: string, lesson: string, category: string }
   * @returns {Promise<array>} Array of filtered flashcards
   */
  /**
   * Convert a filter value to an ILIKE pattern with trailing-* wildcard
   * support, matching the header filter / practice semantics.
   */
  getFilterPattern(filterValue) {
    if (!filterValue || String(filterValue).trim() === '') {
      return null;
    }
    const trimmed = String(filterValue).trim();
    if (trimmed.endsWith('*')) {
      return trimmed.substring(0, trimmed.length - 1) + '%';
    }
    return trimmed;
  }

  /** A user's flashcards matching the given filters. */
  async getUserFlashcardsFiltered(userId, filters = {}) {
    const filterConditions = [];
    const params = [userId];
    let paramIndex = 2;

    const classPattern = this.getFilterPattern(filters.class);
    if (classPattern) {
      filterConditions.push(`AND class ILIKE $${paramIndex}`);
      params.push(classPattern);
      paramIndex += 1;
    }

    const lessonPattern = this.getFilterPattern(filters.lesson);
    if (lessonPattern) {
      filterConditions.push(`AND lesson ILIKE $${paramIndex}`);
      params.push(lessonPattern);
      paramIndex += 1;
    }

    const categoryPattern = this.getFilterPattern(filters.category);
    if (categoryPattern) {
      filterConditions.push(`AND category ILIKE $${paramIndex}`);
      params.push(categoryPattern);
    }

    const result = await this.database.query(
      this.constructor.queries.select_user_flashcards_filtered_template.replace(
        '{{filter_clause}}',
        filterConditions.join('\n  ')
      ),
      params
    );
    return result.rows;
  }

  /**
   * Get a specific flashcard
   * @param {string} flashcardId - Flashcard ID
   * @param {string} userId - User ID (to check ownership/sharing)
   * @returns {Promise<object>} Flashcard object or null
   */
  async getFlashcard(flashcardId, userId) {
    const result = await this.database.query(
      this.constructor.queries.select_flashcard_with_access,
      [flashcardId, userId]
    );

    const [card] = await this.attachUserNames(result.rows, 'created_by');
    return card || null;
  }

  /**
   * Update a flashcard
   * @param {string} flashcardId - Flashcard ID
   * @param {string} userId - User ID (must be owner)
   * @param {object} updates - Fields to update (question, answer, lesson, is_private)
   * @returns {Promise<object>} Updated flashcard
   */
  async updateFlashcard(flashcardId, userId, updates) {
    // Verify ownership
    const checkResult = await this.database.query(this.constructor.queries.select_flashcard_owner, [
      flashcardId,
    ]);

    if (checkResult.rows.length === 0 || checkResult.rows[0].created_by !== userId) {
      return null;
    }

    const allowedFields = [
      'question',
      'answer',
      'lesson',
      'category',
      'class',
      'is_private',
      'question_type',
      'lang',
      'answer_lang',
      'answer_mode',
      'question_form',
      'answer_form',
      'question_media_id',
      'answer_media_id',
    ];
    const fields = [];
    const values = [];
    let paramCount = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key) && value !== undefined) {
        fields.push(`${key} = $${paramCount}`);
        values.push(value);
        paramCount += 1;
      }
    }

    if (fields.length === 0) {
      return this.getFlashcard(flashcardId, userId);
    }

    values.push(flashcardId);

    const result = await this.database.query(
      this.constructor.queries.update_flashcard_template
        .replace('{{columns}}', fields.join(', '))
        .replace('{{flashcard_id}}', `$${paramCount}`),
      values
    );

    return result.rows[0];
  }

  /**
   * Delete a flashcard
   * @param {string} flashcardId - Flashcard ID
   * @param {string} userId - User ID (must be owner)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteFlashcard(flashcardId, userId) {
    const result = await this.database.query(this.constructor.queries.delete_flashcard, [
      flashcardId,
      userId,
    ]);

    if (result.rowCount > 0) {
      await this.cleanupUnreferencedMedia(userId);
    }
    return result.rowCount > 0;
  }

  /**
   * Share a flashcard with another user
   * @param {string} flashcardId - Flashcard ID to share
   * @param {string} ownerId - User ID who owns the flashcard
   * @param {string} recipientId - User ID to share with
   * @returns {Promise<object>} Share object
   */
  /**
   * List public cards from other users that this user has not removed.
   */
  async getPublicCards(userId) {
    const result = await this.database.query(
      this.constructor.queries.select_public_cards_for_user,
      [userId]
    );
    return this.attachUserNames(result.rows, 'created_by');
  }

  /**
   * Remove a public card from this user's study set (auto-approval opt-out).
   */
  async removePublicCard(userId, flashcardId) {
    await this.database.query(this.constructor.queries.insert_public_card_removal, [
      userId,
      flashcardId,
    ]);
    return true;
  }

  /**
   * Restore a previously removed public card to this user's study set.
   */
  async restorePublicCard(userId, flashcardId) {
    await this.database.query(this.constructor.queries.delete_public_card_removal, [
      userId,
      flashcardId,
    ]);
    return true;
  }

  /**
   * Remove multiple public cards from this user's study set in one statement.
   * @returns {Promise<number>} Count of removal markers created
   */
  async removePublicCardsBatch(userId, flashcardIds) {
    const result = await this.database.query(
      this.constructor.queries.insert_public_card_removals_batch,
      [userId, flashcardIds]
    );
    return result.rowCount;
  }

  /**
   * Restore multiple removed public cards in one statement.
   * @returns {Promise<number>} Count of removal markers deleted
   */
  async restorePublicCardsBatch(userId, flashcardIds) {
    const result = await this.database.query(
      this.constructor.queries.delete_public_card_removals_batch,
      [userId, flashcardIds]
    );
    return result.rowCount;
  }

  /**
   * List public cards this user removed (for undo).
   */
  async getRemovedPublicCards(userId) {
    const result = await this.database.query(this.constructor.queries.select_removed_public_cards, [
      userId,
    ]);
    return this.attachUserNames(result.rows, 'created_by');
  }

  /**
   * Set visibility (public/private) for multiple owned flashcards at once.
   * Only cards owned by ownerId are affected.
   * @returns {Promise<number>} Count of cards updated
   */
  async setFlashcardsVisibilityBatch(ownerId, flashcardIds, isPrivate) {
    const result = await this.database.query(
      this.constructor.queries.update_flashcards_visibility_batch,
      [isPrivate, ownerId, flashcardIds]
    );
    return result.rows.length;
  }

  /**
   * Share multiple flashcards with multiple recipients in one operation.
   * Attempts every flashcard/recipient pair; failures are collected per
   * pair rather than aborting the batch.
   * @param {string} ownerId - User ID who owns the flashcards
   * @param {string[]} flashcardIds - Flashcards to share
   * @param {Array<{user_id: string, username: string}>} recipients - Resolved recipients
   * @returns {Promise<{shared: number, failures: Array<{flashcardId: string, username: string, error: string}>}>}
   */
  async shareFlashcardsBatch(ownerId, flashcardIds, recipients) {
    const results = { shared: 0, failures: [] };

    for (const flashcardId of flashcardIds) {
      for (const recipient of recipients) {
        try {
          await this.shareFlashcard(flashcardId, ownerId, recipient.user_id);
          results.shared += 1;
        } catch (error) {
          results.failures.push({
            flashcardId,
            username: recipient.username,
            error: error.message,
          });
        }
      }
    }

    return results;
  }

  /** Share a flashcard the owner owns with another user; refused when the owner does not own it. */
  async shareFlashcard(flashcardId, ownerId, recipientId) {
    // Verify ownership
    const checkResult = await this.database.query(this.constructor.queries.select_flashcard_owner, [
      flashcardId,
    ]);

    if (checkResult.rows.length === 0 || checkResult.rows[0].created_by !== ownerId) {
      throw new Error('Not authorized to share this flashcard');
    }

    // Prevent sharing with self
    if (ownerId === recipientId) {
      throw new Error('Cannot share with yourself');
    }

    // Insert or update share (ON CONFLICT to handle existing shares)
    const result = await this.database.query(this.constructor.queries.upsert_flashcard_share, [
      ownerId,
      recipientId,
      flashcardId,
    ]);

    return result.rows[0];
  }

  /**
   * Revoke a flashcard share
   * @param {string} flashcardId - Flashcard ID
   * @param {string} ownerId - User ID who owns the flashcard
   * @param {string} recipientId - User ID who received the share
   * @returns {Promise<boolean>} True if revoked (share record deleted)
   */
  async revokeShare(flashcardId, ownerId, recipientId) {
    const result = await this.database.query(this.constructor.queries.revoke_flashcard_share, [
      flashcardId,
      ownerId,
      recipientId,
    ]);

    return result.rowCount > 0;
  }

  /**
   * Accept a shared flashcard
   * @param {string} shareId - Share ID
   * @param {string} recipientId - User ID accepting the share
   * @returns {Promise<object>} Updated share
   */
  async acceptShare(shareId, recipientId) {
    const result = await this.database.query(this.constructor.queries.accept_flashcard_share, [
      shareId,
      recipientId,
    ]);

    return result.rows[0] || null;
  }

  /**
   * Reject a shared flashcard
   * @param {string} shareId - Share ID
   * @param {string} recipientId - User ID rejecting the share
   * @returns {Promise<object>} Deleted share identifiers
   * Note: Rejection deletes the share record (not reported to the owner),
   * so the owner may share the card again later.
   */
  async rejectShare(shareId, recipientId) {
    const result = await this.database.query(this.constructor.queries.reject_flashcard_share, [
      shareId,
      recipientId,
    ]);

    return result.rows[0] || null;
  }

  /**
   * Get pending shares for a user
   * @param {string} recipientId - User ID
   * @returns {Promise<array>} Array of pending shares
   */
  async getPendingShares(recipientId) {
    const result = await this.database.query(this.constructor.queries.select_pending_shares, [
      recipientId,
    ]);

    return this.attachUserNames(result.rows, 'owner_id');
  }

  /**
   * Get accepted shares for a user
   * @param {string} recipientId - User ID
   * @returns {Promise<array>} Array of accepted shares
   */
  async getAcceptedShares(recipientId) {
    const result = await this.database.query(this.constructor.queries.select_accepted_shares, [
      recipientId,
    ]);

    return this.attachUserNames(result.rows, 'owner_id');
  }

  /**
   * Get all shares owned by a user (to see who they've shared with)
   * @param {string} ownerId - User ID
   * @returns {Promise<array>} Array of shares
   */
  async getOwnedShares(ownerId) {
    const result = await this.database.query(this.constructor.queries.select_owned_shares, [
      ownerId,
    ]);

    return this.attachUserNames(result.rows, 'recipient_id');
  }

  /**
   * Get distinct classes visible to a user (owned or created)
   * @param {string} userId - User ID
   * @returns {Promise<array>} Array of class names
   */
  async getDistinctClasses(userId) {
    const result = await this.database.query(this.constructor.queries.select_distinct_classes, [
      userId,
    ]);
    return result.rows.map((row) => row.class);
  }

  /**
   * Get distinct lessons visible to a user (owned or created)
   * @param {string} userId - User ID
   * @returns {Promise<array>} Array of lesson names
   */
  async getDistinctLessons(userId) {
    const result = await this.database.query(this.constructor.queries.select_distinct_lessons, [
      userId,
    ]);
    return result.rows.map((row) => row.lesson);
  }

  /**
   * Get distinct categories visible to a user (owned or created)
   * @param {string} userId - User ID
   * @returns {Promise<array>} Array of category names
   */
  async getDistinctCategories(userId) {
    const result = await this.database.query(this.constructor.queries.select_distinct_categories, [
      userId,
    ]);
    return result.rows.map((row) => row.category);
  }

  /**
   * Get distinct lessons for a specific class visible to a user
   * @param {string} className - Class name
   * @param {string} userId - User ID
   * @returns {Promise<array>} Array of lesson names
   */
  async getDistinctLessonsForClass(className, userId) {
    const result = await this.database.query(
      this.constructor.queries.select_distinct_lessons_for_class,
      [className, userId]
    );
    return result.rows.map((row) => row.lesson);
  }
}

export const entriesService = new EntriesService();

export { EntriesService };
export default entriesService;
