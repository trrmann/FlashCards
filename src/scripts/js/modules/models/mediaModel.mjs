import { TableModel } from 'platform-master-data';

/** Images and audio a card slot can hold (stored as text). */
export class MediaModel extends TableModel {
  static tableName = 'media';
  static requires = [];
}

export default MediaModel;
