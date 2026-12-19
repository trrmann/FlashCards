import { TableModel } from 'platform-master-data';

/** The choices of a multiple-choice card. */
export class FlashcardOptionsModel extends TableModel {
  static tableName = 'flashcard_options';
  static requires = ['flashcards', 'media'];
}

export default FlashcardOptionsModel;
