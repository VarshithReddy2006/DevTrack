import type { ConceptDefinition } from './concepts.types.js';
import { CS_MODULE_1 } from './csModules/csModule1.js';
import { CS_MODULE_2 } from './csModules/csModule2.js';
import { CS_MODULE_3 } from './csModules/csModule3.js';
import { CS_MODULE_4 } from './csModules/csModule4.js';
import { CS_MODULE_5 } from './csModules/csModule5.js';
import { CS_MODULE_6 } from './csModules/csModule6.js';

// Sequential CS Concepts & Engineering Interviews curriculum organized into 6 modules / 32 subtopics:
// - Modules 1-4 (OOPs & LLD, OS, DBMS & Practical SQL, Computer Networks): scored directly on Core CS Placement Radar.
// - Module 5 (Distributed Systems): explicit optional bonus track (never penalizes Core CS score).
// - Module 6 (Behavioral & Leadership): scored safely on Placement Radar's Behavioral Readiness axis.
export const CS_CONCEPTS_CATALOG: ConceptDefinition[] = [
  ...CS_MODULE_1,
  ...CS_MODULE_2,
  ...CS_MODULE_3,
  ...CS_MODULE_4,
  ...CS_MODULE_5,
  ...CS_MODULE_6,
];
