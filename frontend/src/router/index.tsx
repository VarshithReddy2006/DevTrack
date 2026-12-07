import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SignedIn, SignedOut, useAuth } from '@clerk/clerk-react';
import { AppShell } from '../components/layout/AppShell';
import { SkeletonCard } from '../components/skeletons/SkeletonCard';
import { DashboardSkeleton } from '../components/skeletons/DashboardSkeleton';
import { ErrorBoundary } from '../components/shared/ErrorBoundary';
import { LoginPage } from '../pages/LoginPage';
import { SignupPage } from '../pages/SignupPage';
import { LandingPage } from '../pages/LandingPage';
import FocusPage from '../pages/FocusPage';
import { FlagRoute } from './FlagRoute';
import { INTERVIEW_STUDIO_FLAG, INTERVIEW_STUDIO_PATH } from '../features/interview/interview';
import { JOB_TARGET_FLAG } from '../features/resume-tracker/jobTargets';
import { ATS_LIVE_EDITOR_FLAG } from '../services/resumeEditorService';
import { EditorNavigationGuard } from '../features/resume-tracker/context/EditorNavigationGuard';

const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const RevisionPage = lazy(() => import('../pages/RevisionPage'));
const ContestsPage = lazy(() => import('../features/contests/ContestHubPage'));
const LeaguesPage = lazy(() => import('../features/leagues/LeaguesPage'));
const ProjectsPage = lazy(() => import('../pages/ProjectsPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const PortfolioSettingsPage = lazy(() => import('../pages/PortfolioSettingsPage'));
const AdminPage = lazy(() => import('../pages/AdminPage'));
const ReadinessPage = lazy(() => import('../pages/ReadinessPage'));
const InterviewStudioPage = lazy(() => import('../pages/interview/InterviewStudioPage'));
const InterviewReviewPage = lazy(() => import('../pages/interview/InterviewReviewPage'));

// Public Editorial & Documentation Workspaces
const AboutPage = lazy(() => import('../pages/public/AboutPage'));
const BlogPage = lazy(() => import('../pages/public/BlogPage'));
const BlogArticlePage = lazy(() => import('../pages/public/BlogArticlePage'));
const CareersPage = lazy(() => import('../pages/public/CareersPage'));
const DocsPage = lazy(() => import('../pages/public/DocsPage'));
const ContactPage = lazy(() => import('../pages/public/ContactPage'));
const LegalPage = lazy(() => import('../pages/public/LegalPage'));

// Resume Tracker Workspace
const ResumeEntryWorkspace = lazy(() => import('../features/resume-tracker/pages/ResumeEntryWorkspace').then(module => ({ default: module.ResumeEntryWorkspace })));
const ResumeEditorWorkspace = lazy(() => import('../features/resume-tracker/pages/ResumeEditorWorkspace').then(module => ({ default: module.ResumeEditorWorkspace })));
const ResumeAnalysisWorkspace = lazy(() => import('../features/resume-tracker/pages/ResumeAnalysisWorkspace').then(module => ({ default: module.ResumeAnalysisWorkspace })));
const JobTargetsWorkspace = lazy(() => import('../features/resume-tracker/pages/JobTargetsWorkspace').then(module => ({ default: module.JobTargetsWorkspace })));
const JobTargetDetailWorkspace = lazy(() => import('../features/resume-tracker/pages/JobTargetDetailWorkspace').then(module => ({ default: module.JobTargetDetailWorkspace })));

// Readiness Domain Workspaces
const DSAIntelligencePage = lazy(() => import('../pages/readiness/DSAIntelligencePage'));
const RoadmapIntelligencePage = lazy(() => import('../pages/readiness/RoadmapIntelligencePage'));
const EvolutionIntelligencePage = lazy(() => import('../pages/readiness/EvolutionIntelligencePage'));
const AIGuidancePage = lazy(() => import('../pages/readiness/AIGuidancePage'));
const ConceptsHubPage = lazy(() => import('../pages/readiness/ConceptsHubPage'));
const ConceptFlowPage = lazy(() => import('../pages/readiness/ConceptFlowPage'));
const RevisionNotesVaultPage = lazy(() => import('../pages/readiness/RevisionNotesVaultPage'));
const BetaDashboardPage = lazy(() => import('../pages/admin/BetaDashboardPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

const skeletonVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

const PageFallback: React.FC<{ useDashboardSkeleton?: boolean }> = ({ useDashboardSkeleton = false }) => (
  <motion.div
    initial="initial"
    animate="animate"
    exit="exit"
    variants={skeletonVariants}
    transition={{ duration: 0.25 }}
  >
    {useDashboardSkeleton ? (
      <DashboardSkeleton />
    ) : (
      <div className="flex flex-col gap-4">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </div>
    )}
  </motion.div>
);

/**
 * ProtectedLayout renders AppShell (with Outlet) for signed-in users,
 * or redirects to /login for signed-out users.
 * Using useAuth directly avoids React Router v7 issues with Clerk's
 * <SignedIn>/<SignedOut> conditional wrappers inside layout route elements.
 */
const ProtectedLayout: React.FC = () => {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) return null;
  if (!isSignedIn) return <Navigate to="/login" replace />;

  return <AppShell />;
};

export const AppRouter: React.FC = () => {
  return (
    <EditorNavigationGuard><Routes>
      {/* Public Routes */}
      <Route
        path="/"
        element={
          <>
            <SignedIn><Navigate to="/dashboard" replace /></SignedIn>
            <SignedOut><LandingPage /></SignedOut>
          </>
        }
      />

      <Route
        path="/login/*"
        element={
          <>
            <SignedIn><Navigate to="/dashboard" replace /></SignedIn>
            <SignedOut><LoginPage /></SignedOut>
          </>
        }
      />

      <Route
        path="/signup/*"
        element={
          <>
            <SignedIn><Navigate to="/dashboard" replace /></SignedIn>
            <SignedOut><SignupPage /></SignedOut>
          </>
        }
      />

      {/* Public Editorial & Legal Pages */}
      <Route path="/about" element={<Suspense fallback={<PageFallback />}><AboutPage /></Suspense>} />
      <Route path="/blog" element={<Suspense fallback={<PageFallback />}><BlogPage /></Suspense>} />
      <Route path="/blog/:slug" element={<Suspense fallback={<PageFallback />}><BlogArticlePage /></Suspense>} />
      <Route path="/careers" element={<Suspense fallback={<PageFallback />}><CareersPage /></Suspense>} />
      <Route path="/contact" element={<Suspense fallback={<PageFallback />}><ContactPage /></Suspense>} />
      <Route path="/docs" element={<Suspense fallback={<PageFallback />}><DocsPage mode="docs" /></Suspense>} />
      <Route path="/guides" element={<Suspense fallback={<PageFallback />}><DocsPage mode="guides" /></Suspense>} />
      <Route path="/architecture" element={<Suspense fallback={<PageFallback />}><DocsPage mode="architecture" /></Suspense>} />
      <Route path="/privacy" element={<Suspense fallback={<PageFallback />}><LegalPage policyKey="privacy" /></Suspense>} />
      <Route path="/terms" element={<Suspense fallback={<PageFallback />}><LegalPage policyKey="terms" /></Suspense>} />
      <Route path="/security" element={<Suspense fallback={<PageFallback />}><LegalPage policyKey="security" /></Suspense>} />
      <Route path="/cookies" element={<Suspense fallback={<PageFallback />}><LegalPage policyKey="cookies" /></Suspense>} />

      {/* Public profile: reachable without signing in, so it lives outside ProtectedLayout */}
      {['/u/:username', '/portfolio/:username'].map(path => (
        <Route
          key={path}
          path={path}
          element={
            <ErrorBoundary pageName="Public Profile">
              <Suspense fallback={<PageFallback />}>
                <ProfilePage isPublicView={true} />
              </Suspense>
            </ErrorBoundary>
          }
        />
      ))}

      {/* Protected Routes Layout */}
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/dashboard"
          element={
            <ErrorBoundary pageName="Dashboard">
              <Suspense fallback={<PageFallback useDashboardSkeleton />}>
                <DashboardPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/focus"
          element={
            <ErrorBoundary pageName="Focus">
              <FocusPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/dsa/revision"
          element={
            <ErrorBoundary pageName="Revision Radar">
              <Suspense fallback={<PageFallback />}>
                <RevisionPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/contests"
          element={
            <ErrorBoundary pageName="Contest Hub">
              <Suspense fallback={<PageFallback />}>
                <ContestsPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/leagues"
          element={
            <ErrorBoundary pageName="Weekly League">
              <Suspense fallback={<PageFallback />}>
                <LeaguesPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/profile"
          element={
            <ErrorBoundary pageName="Progress">
              <Suspense fallback={<PageFallback />}>
                <ProfilePage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/profile/portfolio"
          element={
            <ErrorBoundary pageName="Portfolio Settings">
              <Suspense fallback={<PageFallback />}>
                <PortfolioSettingsPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route path="/settings" element={<Navigate to="/profile?tab=identity" replace />} />
        <Route
          path="/admin"
          element={
            <ErrorBoundary pageName="Admin">
              <Suspense fallback={<PageFallback />}>
                <AdminPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/beta/dashboard"
          element={
            <ErrorBoundary pageName="Beta Dashboard">
              <Suspense fallback={<PageFallback />}>
                <BetaDashboardPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/projects"
          element={
            <ErrorBoundary pageName="Projects">
              <Suspense fallback={<PageFallback />}>
                <ProjectsPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/resume"
          element={
            <ErrorBoundary pageName="Resume Entry">
              <Suspense fallback={<PageFallback />}>
                <ResumeEntryWorkspace />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/resume/editor"
          element={
            <ErrorBoundary pageName="Resume bullet editor">
              <Suspense fallback={<PageFallback />}>
                <FlagRoute flagKey={ATS_LIVE_EDITOR_FLAG} redirectTo="/resume"><ResumeEditorWorkspace /></FlagRoute>
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/resume/analysis/:sessionId"
          element={
            <ErrorBoundary pageName="Resume Analysis">
              <Suspense fallback={<PageFallback />}>
                <ResumeAnalysisWorkspace />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/resume/targets"
          element={
            <ErrorBoundary pageName="Job Targets">
              <FlagRoute flagKey={JOB_TARGET_FLAG} redirectTo="/resume">
                <Suspense fallback={<PageFallback />}>
                  <JobTargetsWorkspace />
                </Suspense>
              </FlagRoute>
            </ErrorBoundary>
          }
        />
        <Route
          path="/resume/targets/:jobTargetId"
          element={
            <ErrorBoundary pageName="Job Target">
              <FlagRoute flagKey={JOB_TARGET_FLAG} redirectTo="/resume">
                <Suspense fallback={<PageFallback />}>
                  <JobTargetDetailWorkspace />
                </Suspense>
              </FlagRoute>
            </ErrorBoundary>
          }
        />

        {/* ─── Readiness Intelligence OS ─── */}
        <Route
          path="/readiness"
          element={
            <ErrorBoundary pageName="Mission Control">
              <Suspense fallback={<PageFallback />}>
                <ReadinessPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/dsa"
          element={
            <ErrorBoundary pageName="DSA Intelligence">
              <Suspense fallback={<PageFallback />}>
                <DSAIntelligencePage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/roadmap"
          element={
            <ErrorBoundary pageName="Roadmap Intelligence">
              <Suspense fallback={<PageFallback />}>
                <RoadmapIntelligencePage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/evolution"
          element={
            <ErrorBoundary pageName="Evolution Intelligence">
              <Suspense fallback={<PageFallback />}>
                <EvolutionIntelligencePage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/copilot"
          element={
            <ErrorBoundary pageName="AI Guidance">
              <Suspense fallback={<PageFallback />}>
                <AIGuidancePage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/concepts"
          element={
            <ErrorBoundary pageName="System Design & CS Core Concepts">
              <Suspense fallback={<PageFallback />}>
                <ConceptsHubPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/concepts/revision-notes"
          element={
            <ErrorBoundary pageName="Revision Notes & PDFs">
              <Suspense fallback={<PageFallback />}>
                <RevisionNotesVaultPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/concepts/:subjectSlug"
          element={
            <ErrorBoundary pageName="Concept Flow">
              <Suspense fallback={<PageFallback />}>
                <ConceptFlowPage />
              </Suspense>
            </ErrorBoundary>
          }
        />
        <Route
          path="/readiness/system-design"
          element={<Navigate to="/readiness/concepts/system-design" replace />}
        />
        <Route
          path="/readiness/cs-distributed"
          element={<Navigate to="/readiness/concepts" replace />}
        />

        <Route
          path={INTERVIEW_STUDIO_PATH}
          element={
            <ErrorBoundary pageName="Interview Studio">
              <FlagRoute flagKey={INTERVIEW_STUDIO_FLAG} redirectTo="/readiness">
                <Suspense fallback={<PageFallback />}>
                  <InterviewStudioPage />
                </Suspense>
              </FlagRoute>
            </ErrorBoundary>
          }
        />
        <Route
          path={`${INTERVIEW_STUDIO_PATH}/:sessionId/review`}
          element={
            <ErrorBoundary pageName="Interview Review">
              <FlagRoute flagKey={INTERVIEW_STUDIO_FLAG} redirectTo="/readiness">
                <Suspense fallback={<PageFallback />}>
                  <InterviewReviewPage />
                </Suspense>
              </FlagRoute>
            </ErrorBoundary>
          }
        />
        <Route path="/goals" element={<Navigate to="/dashboard" replace />} />
        <Route path="/challenges" element={<Navigate to="/dashboard" replace />} />
        <Route path="/achievements" element={<Navigate to="/profile" replace />} />
        <Route path="/leaderboard" element={<Navigate to="/profile" replace />} />
        <Route path="/notifications" element={<Navigate to="/dashboard" replace />} />
      </Route>

      {/* Unknown URLs get a real 404 page, signed in or not */}
      <Route
        path="*"
        element={
          <ErrorBoundary pageName="Not Found">
            <Suspense fallback={<PageFallback />}>
              <NotFoundPage />
            </Suspense>
          </ErrorBoundary>
        }
      />
    </Routes></EditorNavigationGuard>
  );
};
