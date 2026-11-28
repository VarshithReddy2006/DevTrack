import type { SystemDesignConceptDefinition } from './concepts.types.js';
import { SD_MODULE_1 } from './sdModules/module1.js';
import { SD_MODULE_2 } from './sdModules/module2.js';
import { SD_MODULE_3 } from './sdModules/module3.js';
import { SD_MODULE_4 } from './sdModules/module4.js';
import { SD_MODULE_5 } from './sdModules/module5.js';
import { SD_MODULE_6 } from './sdModules/module6.js';
import { SD_MODULE_7 } from './sdModules/module7.js';

// Sequential System Design curriculum aligned with roadmap.sh/system-design & liquidslr/system-design-notes.
// 7 Modules covering 26 subtopics (Foundations, Networking, Data & Sharding, Caching, Messaging, Reliability/Security, Case Studies).
export const SYSTEM_DESIGN_CATALOG: SystemDesignConceptDefinition[] = [
  ...SD_MODULE_1,
  ...SD_MODULE_2,
  ...SD_MODULE_3,
  ...SD_MODULE_4,
  ...SD_MODULE_5,
  ...SD_MODULE_6,
  ...SD_MODULE_7,
];
