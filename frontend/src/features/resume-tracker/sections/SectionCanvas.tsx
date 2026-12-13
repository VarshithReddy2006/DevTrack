import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { OverviewSection } from './OverviewSection';
import { JobMatchSection } from './JobMatchSection';
import { MissingSkillsSection } from './MissingSkillsSection';
import { ImprovementCenterSection } from './ImprovementCenterSection';

interface SectionCanvasProps {
  activeSection: string;
}

const sectionVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
};

export const SectionCanvas: React.FC<SectionCanvasProps> = ({ activeSection }) => {
  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSection}
          variants={sectionVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeSection === 'overview' && (
            <div className="flex flex-col gap-6">
              <OverviewSection />
              <ImprovementCenterSection />
            </div>
          )}
          {activeSection === 'job-match' && <JobMatchSection />}
          {activeSection === 'missing-skills' && <MissingSkillsSection />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
