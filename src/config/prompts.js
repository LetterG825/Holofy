/**
 * Meta-Prompt Router for 4 Independent Studio Workflows:
 * - (holographic | lenticular) x (hasSubjectImage: true | false)
 */

import { buildHoloWithSubjectPrompt } from './prompts-holo-img.js';
import { buildHoloTextOnlyPrompt } from './prompts-holo-text.js';
import { buildLentWithSubjectPrompt } from './prompts-lent-img.js';
import { buildLentTextOnlyPrompt } from './prompts-lent-text.js';

export function buildMetaPrompt({ mode = 'holographic', hasSubjectImage = true } = {}) {
  if (mode === 'lenticular') {
    return hasSubjectImage ? buildLentWithSubjectPrompt() : buildLentTextOnlyPrompt();
  }
  return hasSubjectImage ? buildHoloWithSubjectPrompt() : buildHoloTextOnlyPrompt();
}
