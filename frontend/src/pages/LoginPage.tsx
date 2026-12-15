import React from 'react';
import { SignIn } from '@clerk/clerk-react';
import { StudioAuthShell, STUDIO_CLERK_APPEARANCE } from '../components/auth/StudioAuthShell';

export const LoginPage: React.FC = () => {
  return (
    <StudioAuthShell
      eyebrow="STUDIO DAYLIGHT ENTRY"
      headline="Return to your"
      italicEmphasis="engineering studio."
      subcopy="Pick up right where you left off across sequential system design flows, active focus blocks, and repository milestones."
    >
      <SignIn
        routing="path"
        path="/login"
        signUpUrl="/signup"
        appearance={STUDIO_CLERK_APPEARANCE}
      />
    </StudioAuthShell>
  );
};

export default LoginPage;
