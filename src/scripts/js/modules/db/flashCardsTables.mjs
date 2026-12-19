import { TableRegistry } from 'platform-master-data';
import { LessonsModel } from '../models/lessonsModel.mjs';
import { MediaModel } from '../models/mediaModel.mjs';
import { FlashcardsModel } from '../models/flashcardsModel.mjs';
import { FlashcardOptionsModel } from '../models/flashcardOptionsModel.mjs';
import { PublicCardRemovalsModel } from '../models/publicCardRemovalsModel.mjs';
import { FlashcardSharesModel } from '../models/flashcardSharesModel.mjs';
import { LeitnerBoxesModel } from '../models/leitnerBoxesModel.mjs';
import { FlashcardLeitnerProgressModel } from '../models/flashcardLeitnerProgressModel.mjs';
import { PracticeHistoryModel } from '../models/practiceHistoryModel.mjs';
import { SessionCardAttemptsModel } from '../models/sessionCardAttemptsModel.mjs';
import { DifficultyHistoryModel } from '../models/difficultyHistoryModel.mjs';
import { QuizzesModel } from '../models/quizzesModel.mjs';
import { QuizQuestionsModel } from '../models/quizQuestionsModel.mjs';
import { QuizResultsModel } from '../models/quizResultsModel.mjs';
import { ImportExportLogsModel } from '../models/importExportLogsModel.mjs';
import { UserSettingsModel } from '../models/userSettingsModel.mjs';
import { SessionModel } from '../models/sessionModel.mjs';

/** The ordered FlashCards table registry: referenced tables are provisioned first. */
export class FlashCardsTables extends TableRegistry {
  /** Model registration order. */
  static MODELS = [
    [1, LessonsModel],
    [2, MediaModel],
    [3, FlashcardsModel],
    [4, FlashcardOptionsModel],
    [5, PublicCardRemovalsModel],
    [6, FlashcardSharesModel],
    [7, LeitnerBoxesModel],
    [8, FlashcardLeitnerProgressModel],
    [9, PracticeHistoryModel],
    [10, SessionCardAttemptsModel],
    [11, DifficultyHistoryModel],
    [12, QuizzesModel],
    [13, QuizQuestionsModel],
    [14, QuizResultsModel],
    [15, ImportExportLogsModel],
    [16, UserSettingsModel],
    [17, SessionModel],
  ];

  /**
   * @param {import('./flashCardsDatabase.mjs').FlashCardsDatabase} database
   */
  constructor(database) {
    super(database, FlashCardsTables.MODELS);
  }
}

export default FlashCardsTables;
