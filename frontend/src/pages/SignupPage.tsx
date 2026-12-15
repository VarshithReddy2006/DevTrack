import React from 'react';
import { SignUp } from '@clerk/clerk-react';
import { StudioAuthShell, STUDIO_CLERK_APPEARANCE } from '../components/auth/StudioAuthShell';

export const SignupPage: React.FC = () => {
  return (
    <StudioAuthShell
      eyebrow="BEGIN YOUR STUDIO"
      headline="Create your workspace for"
      italicEmphasis="compounding craft."
      subcopy="Replace scattered tutorials and shallow metrics with calm focus sprints, structured mastery flows, and verifiable project delivery."
    >
      <SignUp
        routing="path"
        path="/signup"
        signInUrl="/login"
        appearance={STUDIO_CLERK_APPEARANCE}
      />
    </StudioAuthShell>
  );
};

export default SignupPage;
