/**
 * Delay-tolerant sign-in test entry point (npm run test:delay-login).
 * All behavior lives in the class-based DelayLoginTest module.
 */

import { delayLoginTest } from './delayLoginTest.mjs';

process.exitCode = (await delayLoginTest.execute()) ? 0 : 1;
