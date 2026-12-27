/**
 * Where FlashCards' own lines go (task-460): the logging service through the request queue when `QUEUE_URL` is set,
 * else the console. The framework's client also writes to the console until logging accepts a batch and whenever it
 * stops (global rule 18), so a missing token or right loses nothing. Lines name ids and counts, never card text,
 * usernames or request bodies.
 */

import { format } from 'node:util';
import { LogClient } from 'platform-framework/logging';
import { ServiceLogging } from 'platform-framework/server';
import { IdentityClient, ServiceCapabilities } from 'platform-framework/identity';

/** The FlashCards log: one client for the process, console-only until the server installs another. */
export class FlashCardsLog {
  /** The source FlashCards writes as; the rights end in it (`logging.entries.write.flashcards`). */
  static SOURCE = 'flashcards';

  static #client = null;

  /** The installed client; a console-only one until then. */
  static get client() {
    this.#client ??= new LogClient({ source: this.SOURCE });
    return this.#client;
  }

  /**
   * @param {object} [options]
   * @param {Record<string, string|undefined>} [options.env] - QUEUE_URL, IAM_URL or IAM_PROD_URL, IAM_CLIENT_SECRET
   *   and the service tokens (`IAM_SERVICE_TOKEN_QUEUE`, `IAM_SERVICE_TOKEN_LOGGING`)
   * @param {object} [options.console] - console-like (tests)
   * @param {typeof fetch} [options.fetch] - Tests
   * @returns {LogClient} The installed client
   */
  static install({ env = process.env, console: out, fetch: fetcher } = {}) {
    const baseUrl = env.IAM_URL || env.IAM_PROD_URL;
    const extra = out ? { console: out } : {};
    if (!env.QUEUE_URL || !baseUrl) {
      this.#client = new LogClient({ source: this.SOURCE, ...extra });
      return this.#client;
    }
    const identity = new IdentityClient({
      baseUrl,
      appKey: this.SOURCE,
      clientSecret: env.IAM_CLIENT_SECRET,
      ...(fetcher ? { fetch: fetcher } : {}),
    });
    this.#client = ServiceLogging.forCapabilities({
      source: this.SOURCE,
      queueUrl: env.QUEUE_URL,
      capabilities: ServiceCapabilities.fromEnvironment(identity, env),
      ...extra,
      ...(fetcher ? { fetch: fetcher } : {}),
    });
    return this.#client;
  }

  /** An information line, formatted as `console.log` formats it. */
  static info(...parts) {
    this.client.info(format(...parts));
  }

  /** A warning line. */
  static warn(...parts) {
    this.client.warn(format(...parts));
  }

  /** An error line. */
  static error(...parts) {
    this.client.error(format(...parts));
  }

  /** Send what is waiting, or write it to the console. */
  static async stop() {
    await this.client.stop();
  }
}

export default FlashCardsLog;
