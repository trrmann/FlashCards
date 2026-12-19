import { flashCardsDb } from './flashCardsDatabase.mjs';
import { FlashCardsTables } from './flashCardsTables.mjs';

/** Reads named statements from the SQL folders of the table models (one statement per file). */
export class FlashCardsStatements {
  /** The registry the statements are read through (reading a statement never touches the database). */
  static tables = new FlashCardsTables(flashCardsDb);

  /**
   * The statements by name.
   * @param {Record<string, [string, string]>} files - statement name to [table name, file name without .sql]
   * @returns {Record<string, string>}
   */
  static read(files) {
    const models = new Map(
      FlashCardsTables.MODELS.map(([, ModelClass]) => [
        ModelClass.tableName,
        FlashCardsStatements.tables.model(ModelClass),
      ])
    );
    return Object.fromEntries(
      Object.entries(files).map(([name, [table, file]]) => {
        const model = models.get(table);
        if (!model) {
          throw new Error(`FlashCardsStatements: no table model for "${table}" (${name})`);
        }
        return [name, model.sql(file)];
      })
    );
  }
}

export default FlashCardsStatements;
