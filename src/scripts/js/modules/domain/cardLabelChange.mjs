/**
 * Renaming or removing one class, lesson or category label across a person's own cards. Removing a label keeps the
 * cards. The labels are text on each card, so a "new" one comes into being when a card is given it.
 */
export class CardLabelChange {
  /** Each label type and its column's length limit. */
  static LIMITS = Object.freeze({ class: 255, lesson: 255, category: 100 });

  #type;
  #from;
  #to;
  #inClass;

  constructor(type, from, to, inClass) {
    this.#type = type;
    this.#from = from;
    this.#to = to;
    this.#inClass = inClass;
  }

  /** @param {{ type?: string, from?: string, to?: string, inClass?: string }} body */
  static rename({ type, from, to, inClass } = {}) {
    const change = this.#read(type, from, inClass);
    const name = this.#name(to, 'to');
    if (name.length > this.LIMITS[type]) {
      this.#refuse(`A ${type} name has at most ${this.LIMITS[type]} characters`);
    }
    if (name === change.from) {
      this.#refuse('The new name is the same as the old one');
    }
    return new CardLabelChange(type, change.from, name, change.inClass);
  }

  /** @param {{ type?: string, name?: string, inClass?: string }} body */
  static removal({ type, name, inClass } = {}) {
    const change = this.#read(type, name, inClass);
    return new CardLabelChange(type, change.from, null, change.inClass);
  }

  /** The kind of change. */
  get type() {
    return this.#type;
  }

  /** The statement's values after the owner: old name, new name (null: remove), class limit. */
  get values() {
    return [this.#from, this.#to, this.#inClass];
  }

  static #read(type, from, inClass) {
    if (!Object.hasOwn(this.LIMITS, type ?? '')) {
      this.#refuse('type must be class, lesson or category');
    }
    const limit = typeof inClass === 'string' && inClass.trim() ? inClass.trim() : null;
    if (limit && type === 'class') {
      this.#refuse('inClass is only for lessons and categories');
    }
    // The old name is matched exactly as stored.
    if (typeof from !== 'string' || !from) {
      this.#refuse('The current label name is required');
    }
    return { from, inClass: limit };
  }

  static #name(value, field) {
    const name = typeof value === 'string' ? value.trim() : '';
    if (!name) {
      this.#refuse(`${field} is required`);
    }
    return name;
  }

  static #refuse(message) {
    throw Object.assign(new Error(message), { statusCode: 400 });
  }
}

export default CardLabelChange;
