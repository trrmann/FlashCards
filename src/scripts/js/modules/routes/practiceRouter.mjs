/**
 * Practice Study Routes
 * Endpoints for Leitner system practice mode
 */

import { BaseRouter } from './baseRouter.mjs';
import { practiceService } from '../auth/practiceService.mjs';

/** The /api/practice routes. */
class PracticeRouter extends BaseRouter {
  /** Register this router's routes. */
  registerRoutes() {
    const router = this.router;

    /**
     * GET /practice
     * Display the practice study page
     */
    router.get('/', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.redirect('/login');
        }

        const userId = req.session.userId;
        console.log(`[PRACTICE PAGE LOAD] User ID: ${userId}, User: ${req.session.user?.username}`);

        // Initialize any new flashcards for this user
        try {
          await practiceService.initializeAllCardsForUser(userId);
          console.log(`[PRACTICE] Initialized cards for user ${userId}`);
        } catch (error) {
          console.error('Error in initializeAllCardsForUser:', error.message);
          throw error;
        }

        // Get statistics and schedule
        let stats, schedule, summary, streak;
        try {
          stats = await practiceService.getProgressStats(userId);
        } catch (error) {
          console.error('Error in getProgressStats:', error.message);
          throw error;
        }

        try {
          schedule = await practiceService.getReviewSchedule(userId);
        } catch (error) {
          console.error('Error in getReviewSchedule:', error.message);
          throw error;
        }

        try {
          summary = await practiceService.getTodaysSummary(userId);
        } catch (error) {
          console.error('Error in getTodaysSummary:', error.message);
          throw error;
        }

        try {
          streak = await practiceService.getPracticeStreak(userId);
        } catch (error) {
          console.error('Error in getPracticeStreak:', error.message);
          throw error;
        }

        res.locals.siteData.setTitle('Practice');

        res.render('practice', {
          stats,
          schedule,
          summary,
          streak,
          user: req.session.user,
          isLoggedIn: true,
        });
      } catch (error) {
        console.error('Error loading practice page:', error.message, error.stack);
        res.status(500).json({ status: 'error', error: 'Failed to load practice page' });
      }
    });

    /**
     * GET /api/practice/daily
     * Get all cards due for today's practice
     */
    router.get('/daily', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;
        const dueCards = await practiceService.getDueCardsForToday(userId);

        res.json({
          status: 'success',
          count: dueCards.length,
          cards: dueCards,
        });
      } catch (error) {
        console.error('Error fetching daily cards:', error);
        res.status(500).json({ status: 'error', error: 'Failed to fetch cards' });
      }
    });

    /**
     * GET /api/practice/next
     * Get the next random card for practice from due cards with multiple choice options
     * Query params:
     *   ?catchUp=true to get any available card (not just due today)
     *   ?class=Bio101&category=Taxonomy to filter by class/category/lesson
     */
    router.get('/next', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;
        const catchUpMode = req.query.catchUp === 'true';

        // Extract filters from query params
        const filters = {
          class: req.query.class || null,
          lesson: req.query.lesson || null,
          category: req.query.category || null,
        };

        console.log(
          `[DEBUG] practice/next - User ID from session: ${userId}, Catch-up mode: ${catchUpMode}, Filters:`,
          filters
        );

        // Initialize any new flashcards
        await practiceService.initializeAllCardsForUser(userId);

        // Get next card based on mode, passing filters
        let nextCard;
        if (catchUpMode) {
          nextCard = await practiceService.getNextCatchUpCard(userId);
          console.log(
            `[DEBUG] practice/next (CATCH-UP) - Next card: ${nextCard ? nextCard.question.substring(0, 50) : 'null'}`
          );
        } else {
          // Pass filters to getDueCardsForToday
          const dueCards = await practiceService.getDueCardsForToday(userId, filters);
          console.log(
            `[DEBUG] practice/next - Due cards found: ${dueCards.length}`,
            dueCards.length > 0 ? `First card: ${dueCards[0].question.substring(0, 50)}` : 'none'
          );
          if (dueCards.length > 0) {
            const randomIndex = Math.floor(Math.random() * dueCards.length);
            nextCard = dueCards[randomIndex];
            console.log(
              `[DEBUG] practice/next - SELECTED CARD: "${nextCard.question}", Category: "${nextCard.category}", Class: "${nextCard.class}", Lesson: "${nextCard.lesson}"`
            );
          } else {
            nextCard = null;
          }
          console.log(
            `[DEBUG] practice/next - Next card: ${nextCard ? nextCard.question.substring(0, 50) : 'null'}`
          );
        }

        if (!nextCard) {
          return res.json({
            status: 'success',
            message: catchUpMode ? 'No more cards to practice' : 'No cards due for today',
            card: null,
            options: null,
            catchUpMode: catchUpMode,
          });
        }

        // Generate multiple choice options
        const options = await practiceService.generateMultipleChoiceOptions(userId, nextCard, 4);

        // Check if not enough options available (need at least 2: 1 correct + 1 wrong)
        if (options && options.insufficientOptions) {
          return res.json({
            status: 'success',
            message:
              'Not enough entries in this category to practice. Add more flashcards to create multiple choice options.',
            card: null,
            options: null,
            insufficientEntries: true,
            diagnostic: options.diagnostic,
          });
        }

        // Check if "None of the above" is in the options
        const hasNoneOfAbove = options.some((opt) => opt.isNoneOfAbove === true);

        // If showing "None of the above", increment the counter
        if (hasNoneOfAbove) {
          await practiceService.incrementNoneOfAboveCount(nextCard.flashcard_id, userId);
        }

        res.json({
          status: 'success',
          card: {
            flashcard_id: nextCard.flashcard_id,
            question: nextCard.question,
            answer: nextCard.answer,
            question_type: nextCard.question_type,
            lang: nextCard.lang,
            answer_lang: nextCard.answer_lang,
            answer_mode: nextCard.answer_mode,
            question_form: nextCard.question_form,
            question_media_data: nextCard.question_media_data,
            answer_form: nextCard.answer_form,
            answer_media_data: nextCard.answer_media_data,
            current_box: nextCard.current_box,
            times_correct: nextCard.times_correct,
            times_incorrect: nextCard.times_incorrect,
          },
          options: options,
          showingNoneOfAbove: hasNoneOfAbove,
        });
      } catch (error) {
        console.error('Error fetching next practice card:', error);
        res.status(500).json({ status: 'error', error: 'Failed to fetch card' });
      }
    });

    /**
     * POST /api/practice/answer
     * Submit an answer for a flashcard and move to appropriate box
     * Body: { flashcardId, selectedOptionIndex }
     */
    router.post('/answer', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;
        console.log('[ANSWER] req.body:', JSON.stringify(req.body));
        console.log('[ANSWER] User ID:', userId);
        const {
          flashcardId,
          selectedAnswer,
          isCorrect,
          sessionStartTime,
          filterClass,
          filterLesson,
          filterCategory,
        } = req.body;

        if (!flashcardId || selectedAnswer === undefined || isCorrect === undefined) {
          console.error('[ANSWER] Missing required fields');
          return res.status(400).json({
            status: 'error',
            error: 'Missing required fields: flashcardId, selectedAnswer, isCorrect',
          });
        }

        console.log(
          `[ANSWER] Processing: flashcardId=${flashcardId}, isCorrect=${isCorrect}, sessionStartTime=${sessionStartTime}`
        );
        console.log(
          `[ANSWER] Filter context: class=${filterClass}, lesson=${filterLesson}, category=${filterCategory}`
        );

        // Get the card to get the correct answer for feedback
        const card = await practiceService.getCardAnswerWithBox(flashcardId, userId);

        if (!card) {
          return res.status(404).json({
            status: 'error',
            error: 'Flashcard not found',
          });
        }

        const correctAnswer = card.answer;

        // Build filter context
        const filterContext = {
          class: filterClass || null,
          lesson: filterLesson || null,
          category: filterCategory || null,
        };

        // Use session-aware tracking if sessionStartTime provided (enhanced mode)
        // Otherwise fall back to simple tracking (backward compatibility)
        let result;

        if (sessionStartTime) {
          console.log('[ANSWER] Using session-aware tracking');
          const sessionDate = new Date(sessionStartTime);
          result = await practiceService.recordPracticeAttemptWithSession(
            userId,
            flashcardId,
            isCorrect,
            null,
            sessionDate,
            filterContext
          );
          console.log('[ANSWER] Result:', {
            needsMoreAttempts: result.needsMoreAttempts,
            attemptNumber: result.attemptNumber,
          });
        } else {
          // Backward compatible: single attempt mode
          console.log('[ANSWER] Using simple tracking (no session)');
          const progress = await practiceService.recordPracticeAttempt(
            userId,
            flashcardId,
            isCorrect,
            null,
            filterContext
          );
          result = {
            progress,
            needsMoreAttempts: false,
            attemptNumber: 1,
            totalNeeded: 1,
            sessionData: { isComplete: true },
          };
        }

        if (!result) {
          return res.status(404).json({
            status: 'error',
            error: 'Flashcard not found',
          });
        }

        res.json({
          status: 'success',
          isCorrect: isCorrect,
          message: isCorrect
            ? `✅ Correct! The answer is: ${correctAnswer}`
            : `❌ Incorrect. The answer is: ${correctAnswer}`,
          correctAnswer: correctAnswer,
          progress: result.progress,
          session: {
            needsMoreAttempts: result.needsMoreAttempts,
            attemptNumber: result.attemptNumber,
            totalNeeded: result.totalNeeded,
            feedback: result.sessionData.feedback,
          },
        });
      } catch (error) {
        console.error('Error recording practice attempt:', error.message);
        console.error('Stack:', error.stack);
        res
          .status(500)
          .json({ status: 'error', error: 'Failed to record answer', details: error.message });
      }
    });

    /**
     * GET /api/practice/dashboard
     * Study status dashboard: overall + per-class/lesson + per-category
     */
    router.get('/dashboard', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        await practiceService.initializeAllCardsForUser(req.session.userId);
        const dashboard = await practiceService.getStudyDashboard(req.session.userId);

        return res.status(200).json({ status: 'success', dashboard });
      } catch (error) {
        console.error('Dashboard error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to load dashboard' });
      }
    });

    /**
     * GET /api/practice/stats
     * Get practice statistics and progress
     * Query params: class, lesson, category (optional filters)
     */
    router.get('/stats', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;

        // Extract filters from query params
        const filters = {
          class: req.query.class || null,
          lesson: req.query.lesson || null,
          category: req.query.category || null,
        };

        console.log(`[DEBUG] practice/stats - User ID: ${userId}, Filters:`, filters);

        // Get stats with filters applied
        const stats = await practiceService.getProgressStats(userId, filters);
        const streak = await practiceService.getPracticeStreak(userId);

        console.log(
          `[DEBUG] practice/stats - Stats returned: box1=${stats.box1}, box2=${stats.box2}, box3=${stats.box3}`
        );

        res.json({
          status: 'success',
          stats,
          streak,
        });
      } catch (error) {
        console.error('Error fetching practice stats:', error);
        res.status(500).json({ status: 'error', error: 'Failed to fetch statistics' });
      }
    });

    /**
     * GET /api/practice/schedule
     * Get the review schedule (when each box is due)
     */
    router.get('/schedule', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;
        const schedule = await practiceService.getReviewSchedule(userId);

        res.json({
          status: 'success',
          schedule,
        });
      } catch (error) {
        console.error('Error fetching schedule:', error);
        res.status(500).json({ status: 'error', error: 'Failed to fetch schedule' });
      }
    });

    /**
     * GET /api/practice/summary
     * Get today's practice summary
     * Query params: class, lesson, category (optional filters)
     */
    router.get('/summary', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;

        // Extract filters from query params
        const filters = {
          class: req.query.class || null,
          lesson: req.query.lesson || null,
          category: req.query.category || null,
        };

        const summary = await practiceService.getTodaysSummary(userId, filters);

        res.json({
          status: 'success',
          summary,
        });
      } catch (error) {
        console.error('Error fetching practice summary:', error);
        res.status(500).json({ status: 'error', error: 'Failed to fetch summary' });
      }
    });

    /**
     * POST /api/practice/difficulty/update-single
     * Update difficulty score for a single flashcard based on performance
     */
    router.post('/difficulty/update-single', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;
        const { flashcardId } = req.body;

        if (!flashcardId) {
          return res.status(400).json({
            status: 'error',
            error: 'Missing required field: flashcardId',
          });
        }

        const result = await practiceService.updateDifficultyScore(flashcardId, userId);

        if (result.error) {
          return res.status(404).json({ status: 'error', error: result.error });
        }

        res.json({
          status: 'success',
          data: result,
        });
      } catch (error) {
        console.error('Error updating difficulty:', error);
        res.status(500).json({ status: 'error', error: 'Failed to update difficulty' });
      }
    });

    /**
     * POST /api/practice/difficulty/update-batch
     * Batch update difficulty scores for all flashcards (optionally filtered by lesson)
     */
    router.post('/difficulty/update-batch', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;
        const { lesson } = req.body;

        const results = await practiceService.batchUpdateDifficultyScores(userId, lesson || null);

        const changed = results.filter((r) => r.changed).length;
        const errors = results.filter((r) => r.error).length;

        res.json({
          status: 'success',
          summary: {
            total: results.length,
            updated: changed,
            errors,
            lesson: lesson || 'all',
          },
          details: results.slice(0, 10), // Return first 10 updates in detail
        });
      } catch (error) {
        console.error('Error in batch update:', error);
        res.status(500).json({ status: 'error', error: 'Failed to batch update' });
      }
    });

    /**
     * GET /api/practice/difficulty/stats
     * Get difficulty distribution and statistics
     */
    router.get('/difficulty/stats', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', error: 'Unauthorized' });
        }

        const userId = req.session.userId;
        const stats = await practiceService.getDifficultyStats(userId);

        if (stats.error) {
          return res.status(500).json({ status: 'error', error: stats.error });
        }

        res.json({
          status: 'success',
          data: stats,
        });
      } catch (error) {
        console.error('Error fetching difficulty stats:', error);
        res.status(500).json({ status: 'error', error: 'Failed to fetch statistics' });
      }
    });
  }
}

export const practiceRouter = new PracticeRouter();

export { PracticeRouter };
export default practiceRouter.router;
