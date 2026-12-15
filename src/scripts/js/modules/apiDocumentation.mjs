/**
 * FlashCards' API documentation: the OpenAPI document in src/data/openapi.json, served with its Swagger UI page
 * at /api/docs through platform-framework's ApiDocs. The test apiDocsTest.mjs fails when a route is missing.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiDocs } from 'platform-framework/api-docs';

/** Serves the OpenAPI document and its interactive page. */
export class ApiDocumentation {
  static DOCUMENT_FILE = fileURLToPath(new URL('../../../data/openapi.json', import.meta.url));
  static UI_DIRECTORY = path.dirname(
    fileURLToPath(import.meta.resolve('swagger-ui-dist/package.json'))
  );

  /**
   * @param {object} [env] - On Render, RENDER_EXTERNAL_URL is the deployment's public address; naming it as the
   *   server lets tools that import the document (Postman) call it. Elsewhere the server stays relative.
   */
  static create(env = process.env) {
    const document = JSON.parse(readFileSync(this.DOCUMENT_FILE, 'utf8'));
    if (env.RENDER_EXTERNAL_URL) {
      document.servers = [{ url: env.RENDER_EXTERNAL_URL }];
    }
    return new ApiDocs({
      document,
      uiDirectory: this.UI_DIRECTORY,
    });
  }
}

export default ApiDocumentation;
