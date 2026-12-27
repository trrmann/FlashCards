/**
 * Generated-DDL parity test entry point (npm run test:generated-ddl-parity).
 * All behavior lives in the class-based GeneratedDdlParityTest module.
 */

import { generatedDdlParityTest } from './generatedDdlParityTest.mjs';

process.exitCode = (await generatedDdlParityTest.execute()) ? 0 : 1;
