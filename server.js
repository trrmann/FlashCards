/**
 * FlashCards application entry point.
 * All server behavior lives in the class-based Server module. When the working copy is on, its database starts
 * first, because the server's database settings are read when the server module is loaded.
 */

import { WorkingCopyStartup } from './src/scripts/js/modules/workingCopyStartup.mjs';

const workingCopy = await WorkingCopyStartup.begin();
const { Server } = await import('./src/scripts/js/modules/server.mjs');

new Server({ workingCopy }).start();
