import { FlashCardsLog } from '../flashCardsLog.mjs';
import { BaseRouter } from './baseRouter.mjs';
import { flashCardsDb } from '../db/flashCardsDatabase.mjs';
import { FlashCardsStatements } from '../db/flashCardsStatements.mjs';
import { practiceService } from '../auth/practiceService.mjs';

/** The /api/quiz routes. */
class QuizRouter extends BaseRouter {
  /**
   * A shuffled copy of the array (Fisher-Yates).
   * @param {Array} arr
   * @returns {Array}
   */
  static shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  static QUERY_FILES = {
    select_quiz_cards_template: ['flashcards', 'selectQuizCardsTemplate'],
    insert_quiz: ['quizzes', 'insertQuiz'],
    insert_quiz_question: ['quiz_questions', 'insertQuizQuestion'],
    select_quiz_owned: ['quizzes', 'selectQuizOwned'],
    insert_quiz_result: ['quiz_results', 'insertQuizResult'],
    select_quizzes_with_results: ['quizzes', 'selectQuizzesWithResults'],
    select_quiz_results: ['quiz_results', 'selectQuizResults'],
    select_distinct_classes: ['flashcards', 'quizSelectDistinctClasses'],
    select_distinct_lessons: ['flashcards', 'quizSelectDistinctLessons'],
    select_distinct_lessons_for_class: ['flashcards', 'quizSelectDistinctLessonsForClass'],
    select_distinct_categories: ['flashcards', 'quizSelectDistinctCategories'],
  };

  static queries = FlashCardsStatements.read(QuizRouter.QUERY_FILES);

  /**
   * Helper function to select random questions with difficulty distribution
   * @param {array} flashcards - Array of flashcards with difficulty_score
   * @param {number} totalCount - Total number of flashcards
   * @returns {array} Selected flashcards
   */
  selectRandomQuestions(flashcards, totalCount) {
    // If 20 or fewer total questions, use all
    if (totalCount <= 20) {
      return flashcards;
    }

    // If more than 20 questions, select a reasonable minimum (e.g., 15-20)
    // Distribute by difficulty level
    const targetCount = Math.min(20, Math.ceil(totalCount * 0.75)); // 75% or 20, whichever is smaller

    // Sort by difficulty level to ensure distribution
    // Assume difficulty_score ranges from 1.0 to 5.0
    const byDifficulty = {
      easy: flashcards.filter((f) => f.difficulty_score <= 2.0),
      medium: flashcards.filter((f) => f.difficulty_score > 2.0 && f.difficulty_score <= 3.5),
      hard: flashcards.filter((f) => f.difficulty_score > 3.5),
    };

    // Calculate how many to take from each difficulty level
    // Distribute them proportionally, ensuring we get variety
    const selected = [];
    const perDifficulty = Math.floor(targetCount / 3);
    const remainder = targetCount % 3;

    // Take from each difficulty level
    const easyShuffled = QuizRouter.shuffle(byDifficulty.easy);
    const mediumShuffled = QuizRouter.shuffle(byDifficulty.medium);
    const hardShuffled = QuizRouter.shuffle(byDifficulty.hard);

    // Add proportional amounts
    selected.push(...easyShuffled.slice(0, perDifficulty));
    selected.push(...mediumShuffled.slice(0, perDifficulty));
    selected.push(...hardShuffled.slice(0, perDifficulty + remainder));

    // Final shuffle to randomize order
    return QuizRouter.shuffle(selected);
  }

  /**
   * Build multiple-choice options for each quiz question, mirroring the
   * practice session generator (same class/category distractors with
   * none-of-the-above logic). Falls back to distractors drawn from the
   * other quiz answers when the practice pool is insufficient.
   */
  async buildQuestionOptions(userId, selectedQuestions) {
    const questions = [];
    for (const q of selectedQuestions) {
      let options = await practiceService.generateMultipleChoiceOptions(userId, q, 4);

      if (!Array.isArray(options)) {
        // Insufficient same-class/category distractors: use other quiz answers
        const distractors = QuizRouter.shuffle([
          ...new Set(
            selectedQuestions
              .filter((other) => other.flashcard_id !== q.flashcard_id)
              .map((other) => other.answer)
              .filter((answer) => answer && answer !== q.answer)
          ),
        ]).slice(0, 3);
        options = QuizRouter.shuffle([
          { text: q.answer, isCorrect: true },
          ...distractors.map((text) => ({ text, isCorrect: false })),
        ]);
      }

      questions.push({
        card_id: q.flashcard_id,
        question: q.question,
        answer: q.answer,
        difficulty_score: q.difficulty_score,
        question_type: q.question_type,
        lang: q.lang,
        answer_lang: q.answer_lang,
        question_form: q.question_form,
        question_media_data: q.question_media_data,
        options,
      });
    }
    return questions;
  }

  /** Register this router's routes. */
  registerRoutes() {
    const router = this.router;

    /**
     * POST /api/quiz/start
     * Start a new quiz with random questions from user's flashcards
     * Query params: ?class=ClassName&lesson=LessonName&category=CategoryName (optional filters)
     */
    router.post('/start', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        // Get filter parameters
        const filters = {};
        if (req.query.class) {
          filters.class = req.query.class;
        }
        if (req.query.lesson) {
          filters.lesson = req.query.lesson;
        }
        if (req.query.category) {
          filters.category = req.query.category;
        }

        // Fetch user's flashcards
        const filterConditions = [];
        const params = [req.session.userId];
        let paramIndex = 2;

        if (filters.class) {
          filterConditions.push(`AND class = $${paramIndex}`);
          params.push(filters.class);
          paramIndex++;
        }
        if (filters.lesson) {
          filterConditions.push(`AND lesson = $${paramIndex}`);
          params.push(filters.lesson);
          paramIndex++;
        }
        if (filters.category) {
          filterConditions.push(`AND category = $${paramIndex}`);
          params.push(filters.category);
          paramIndex++;
        }

        const result = await flashCardsDb.query(
          this.constructor.queries.select_quiz_cards_template.replace(
            '{{filter_clause}}',
            filterConditions.join('\n  ')
          ),
          params
        );
        const flashcards = result.rows;

        if (flashcards.length === 0) {
          return res.status(400).json({
            status: 'error',
            message: 'No flashcards available for quiz',
          });
        }

        // Select random questions with difficulty distribution
        const selectedQuestions = this.selectRandomQuestions(flashcards, flashcards.length);

        // Create a new quiz record
        const quizResult = await flashCardsDb.query(this.constructor.queries.insert_quiz, [
          req.session.userId,
          `Quiz - ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`,
          Object.keys(filters).length > 0 ? JSON.stringify(filters) : null,
        ]);

        const quizId = quizResult.rows[0].quiz_id;

        // Add selected questions to quiz_questions table
        for (let i = 0; i < selectedQuestions.length; i++) {
          await flashCardsDb.query(this.constructor.queries.insert_quiz_question, [
            quizId,
            selectedQuestions[i].flashcard_id,
            i + 1,
          ]);
        }

        return res.status(200).json({
          status: 'success',
          quiz_id: quizId,
          total_questions: selectedQuestions.length,
          questions: await this.buildQuestionOptions(req.session.userId, selectedQuestions),
        });
      } catch (error) {
        FlashCardsLog.error('Start quiz error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to start quiz' });
      }
    });

    /**
     * POST /api/quiz/:quizId/submit
     * Submit quiz answers and calculate score
     * Body: { answers: [{ card_id: 'uuid', is_correct: boolean }, ...] }
     */
    router.post('/:quizId/submit', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        const { quizId } = req.params;
        const { answers } = req.body;

        if (!Array.isArray(answers) || answers.length === 0) {
          return res.status(400).json({
            status: 'error',
            message: 'Invalid answers format',
          });
        }

        // Verify quiz belongs to user
        const quizCheck = await flashCardsDb.query(this.constructor.queries.select_quiz_owned, [
          quizId,
          req.session.userId,
        ]);

        if (quizCheck.rows.length === 0) {
          return res.status(404).json({
            status: 'error',
            message: 'Quiz not found',
          });
        }

        // Calculate score
        const correctAnswers = answers.filter((a) => a.is_correct).length;
        const totalQuestions = answers.length;
        const score = Math.round((correctAnswers / totalQuestions) * 100);

        // Store quiz result
        const resultInsert = await flashCardsDb.query(this.constructor.queries.insert_quiz_result, [
          req.session.userId,
          quizId,
          score,
          totalQuestions,
          correctAnswers,
        ]);

        const result = resultInsert.rows[0];

        return res.status(200).json({
          status: 'success',
          result_id: result.result_id,
          score: result.score,
          correct_answers: result.correct_answers,
          total_questions: result.total_questions,
          percentage: `${result.score}%`,
        });
      } catch (error) {
        FlashCardsLog.error('Submit quiz error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to submit quiz' });
      }
    });

    /**
     * GET /api/quiz/history
     * Get user's quiz history with best scores
     */
    router.get('/history', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        const result = await flashCardsDb.query(
          this.constructor.queries.select_quizzes_with_results,
          [req.session.userId]
        );

        return res.status(200).json({
          status: 'success',
          quizzes: result.rows,
        });
      } catch (error) {
        FlashCardsLog.error('Get quiz history error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to fetch quiz history' });
      }
    });

    /**
     * GET /api/quiz/:quizId/results
     * Get detailed results for a specific quiz
     */
    router.get('/:quizId/results', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        const { quizId } = req.params;

        // Verify quiz belongs to user
        const quizCheck = await flashCardsDb.query(this.constructor.queries.select_quiz_owned, [
          quizId,
          req.session.userId,
        ]);

        if (quizCheck.rows.length === 0) {
          return res.status(404).json({
            status: 'error',
            message: 'Quiz not found',
          });
        }

        // Get all results for this quiz
        const results = await flashCardsDb.query(this.constructor.queries.select_quiz_results, [
          quizId,
        ]);

        // Get best score
        const bestResult = results.rows[0];

        return res.status(200).json({
          status: 'success',
          best_score: bestResult?.score || 0,
          best_result_id: bestResult?.result_id,
          all_results: results.rows,
          attempt_count: results.rows.length,
        });
      } catch (error) {
        FlashCardsLog.error('Get quiz results error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to fetch quiz results' });
      }
    });

    /**
     * GET /api/quiz/metadata/classes
     * Get all distinct classes for quiz filtering
     */
    router.get('/metadata/classes', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        const result = await flashCardsDb.query(this.constructor.queries.select_distinct_classes, [
          req.session.userId,
        ]);

        return res.status(200).json({
          status: 'success',
          classes: result.rows.map((row) => row.class),
        });
      } catch (error) {
        FlashCardsLog.error('Get classes error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to fetch classes' });
      }
    });

    /**
     * GET /api/quiz/metadata/lessons
     * All lessons across accessible cards (no class filter)
     */
    router.get('/metadata/lessons', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        const result = await flashCardsDb.query(this.constructor.queries.select_distinct_lessons, [
          req.session.userId,
        ]);

        return res.status(200).json({
          status: 'success',
          lessons: result.rows.map((row) => row.lesson),
        });
      } catch (error) {
        FlashCardsLog.error('Get lessons error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to fetch lessons' });
      }
    });

    /**
     * GET /api/quiz/metadata/lessons/:className
     * Get lessons filtered by class
     */
    router.get('/metadata/lessons/:className', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        const { className } = req.params;

        const result = await flashCardsDb.query(
          this.constructor.queries.select_distinct_lessons_for_class,
          [className, req.session.userId]
        );

        return res.status(200).json({
          status: 'success',
          lessons: result.rows.map((row) => row.lesson),
        });
      } catch (error) {
        FlashCardsLog.error('Get lessons error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to fetch lessons' });
      }
    });

    /**
     * GET /api/quiz/metadata/categories
     * Get all distinct categories for quiz filtering
     */
    router.get('/metadata/categories', async (req, res) => {
      try {
        if (!req.session.userId) {
          return res.status(401).json({ status: 'error', message: 'Not authenticated' });
        }

        const result = await flashCardsDb.query(
          this.constructor.queries.select_distinct_categories,
          [req.session.userId]
        );

        return res.status(200).json({
          status: 'success',
          categories: result.rows.map((row) => row.category),
        });
      } catch (error) {
        FlashCardsLog.error('Get categories error:', error.message);
        return res.status(500).json({ status: 'error', message: 'Failed to fetch categories' });
      }
    });
  }
}

export const quizRouter = new QuizRouter();

export { QuizRouter };
export default quizRouter.router;
