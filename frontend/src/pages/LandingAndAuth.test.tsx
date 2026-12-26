import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LandingPage } from './LandingPage';
import { LoginPage } from './LoginPage';
import { SignupPage } from './SignupPage';
import axiosClient from '../utils/axiosClient';
import { AboutPage } from './public/AboutPage';
import { BlogPage } from './public/BlogPage';
import { BlogArticlePage } from './public/BlogArticlePage';
import { CareersPage } from './public/CareersPage';
import { DocsPage } from './public/DocsPage';
import { ContactPage } from './public/ContactPage';
import { LegalPage } from './public/LegalPage';

const clerkMock = vi.hoisted(() => ({
  signInProps: null as Record<string, unknown> | null,
  signUpProps: null as Record<string, unknown> | null,
}));

vi.mock('@clerk/clerk-react', () => ({
  SignIn: (props: Record<string, unknown>) => {
    clerkMock.signInProps = props;
    return <div data-testid="clerk-signin">Clerk SignIn</div>;
  },
  SignUp: (props: Record<string, unknown>) => {
    clerkMock.signUpProps = props;
    return <div data-testid="clerk-signup">Clerk SignUp</div>;
  },
}));

const FORBIDDEN_PATTERNS = [
  /Pricing/i,
  /Solo Coder/i,
  /\$9\/mo/i,
  /\$29\/mo/i,
  /Start Free/i,
  /Activity Heatmap/i,
  /Contribution Activity/i,
  /akash_dev/i,
  /sarah_codes/i,
  /priya_cpp/i,
  /2,400\+/,
];

function renderInRouter(ui: React.ReactElement, initialEntry = '/') {
  return render(<MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>);
}

if (typeof window.IntersectionObserver === 'undefined') {
  (window as unknown as Record<string, unknown>).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

describe('Studio Daylight Landing, Auth & Public Pages', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    clerkMock.signInProps = null;
    clerkMock.signUpProps = null;
  });

  it('renders the guided path, platform sync, and interactive Pluto showcase', async () => {
    const { container } = renderInRouter(<LandingPage />);

    expect(container.querySelector('.sd-world')).toBeTruthy();
    expect(screen.getByText(/One path from learning/i)).toBeTruthy();

    // Scene 1: Interactive Hero Flow sequence stepping
    fireEvent.click(screen.getByRole('button', { name: /02\s*Pluto AI/i }));
    expect(await screen.findByText(/Pluto Guidance\./i)).toBeTruthy();

    // Scene 2: 4-Frame Guided Path Storyboard (including Frame 04 Readiness radar SVG)
    expect(screen.getByText(/Learn cleanly\./i)).toBeTruthy();
    expect(screen.getByText(/Reason with Pluto\./i)).toBeTruthy();
    expect(screen.getByText(/Ship proof\./i)).toBeTruthy();
    expect(screen.getByText(/Stand out ready\./i)).toBeTruthy();
    expect(screen.getByLabelText(/Readiness domain radar/i)).toBeTruthy();
    expect(screen.getByText('Core Build')).toBeTruthy();
    expect(container.textContent ?? '').not.toMatch(/Minimal micro-goal/i);

    const features = screen.getByRole('region', { name: 'Interactive DevTrack studio features' });
    fireEvent.click(within(features).getByRole('button', { name: 'Pluto AI' }));
    expect(await within(features).findByRole('heading', { name: /No-spoiler engineering hints/i })).toBeTruthy();

    // Scene 3C: Official CP-31 × TLE Eliminators affiliate spotlight & interactive tier preview
    const partner = screen.getByRole('region', {
      name: 'CP-31 by TLE Eliminators',
    });
    expect(partner.textContent ?? '').toMatch(/CP-31 by TLE Eliminators/i);
    expect(within(partner).getByText('Sample progress')).toBeTruthy();
    fireEvent.click(within(partner).getByRole('button', { name: '1600' }));
    expect(within(partner).getByText(/Expert Prep · Rating 1600/i)).toBeTruthy();
    expect(within(partner).getByText('Partitioning the Array')).toBeTruthy();

    const pageText = container.textContent ?? '';
    expect(pageText).toMatch(/Sync LeetCode, Codeforces & GitHub/i);
    for (const pattern of FORBIDDEN_PATTERNS) {
      expect(pageText).not.toMatch(pattern);
    }

    // Zero dead "#" footer links
    const anchors = Array.from(container.querySelectorAll('a'));
    for (const anchor of anchors) {
      expect(anchor.getAttribute('href')).not.toBe('#');
    }
  });

  it('renders LoginPage and SignupPage in Light split-screen mode without Clerk dark baseTheme', () => {
    const { container: loginContainer } = renderInRouter(<LoginPage />, '/login');
    expect(loginContainer.querySelector('.sd-world')).toBeTruthy();
    expect(screen.getByTestId('clerk-signin')).toBeTruthy();
    expect(screen.getByText(/Return to your/i)).toBeTruthy();
    expect((clerkMock.signInProps?.appearance as Record<string, unknown>)?.baseTheme).toBeUndefined();
    expect(loginContainer.textContent ?? '').not.toMatch(/LeetCode|Codeforces|Pricing|\$9/i);

    cleanup();

    const { container: signupContainer } = renderInRouter(<SignupPage />, '/signup');
    expect(signupContainer.querySelector('.sd-world')).toBeTruthy();
    expect(screen.getByTestId('clerk-signup')).toBeTruthy();
    expect(screen.getByText(/Create your workspace for/i)).toBeTruthy();
    expect((clerkMock.signUpProps?.appearance as Record<string, unknown>)?.baseTheme).toBeUndefined();
  });

  it('renders populated About, Blog + Article, Careers, Docs, and Legal pages', () => {
    renderInRouter(<AboutPage />, '/about');
    expect(screen.getByText(/Sequence Over Noise/i)).toBeTruthy();
    cleanup();

    renderInRouter(<BlogPage />, '/blog');
    expect(screen.getByText(/Why Linear Concept Flows Outperform Tutorial Hopping/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Deep Work' }));
    expect(screen.getByText(/Structuring Deep-Work Sprints for Engineers/i)).toBeTruthy();
    expect(screen.queryByText(/Why Linear Concept Flows Outperform Tutorial Hopping/i)).toBeNull();
    cleanup();

    render(
      <MemoryRouter initialEntries={['/blog/linear-concept-flows-vs-tutorial-hopping']}>
        <Routes>
          <Route path="/blog/:slug" element={<BlogArticlePage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/The Hidden Tax of Context Switching/i)).toBeTruthy();
    cleanup();

    renderInRouter(<CareersPage />, '/careers');
    expect(screen.getByText(/Senior Full-Stack Product Engineer/i)).toBeTruthy();
    fireEvent.click(screen.getByText(/Curriculum & Systems Architect/i));
    expect(screen.getByText(/Craft first-principles technical guides/i)).toBeTruthy();
    cleanup();

    renderInRouter(<DocsPage mode="architecture" />, '/architecture');
    expect(screen.getByText(/From Mental Model to Career Verification/i)).toBeTruthy();
    cleanup();

    renderInRouter(<LegalPage policyKey="privacy" />, '/privacy');
    expect(screen.getByText(/Clear stewardship of your/i)).toBeTruthy();
  });

  it('keeps contact fields after a delivery error and confirms a successful retry', async () => {
    const post = vi.spyOn(axiosClient, 'post')
      .mockRejectedValueOnce(new Error('Delivery unavailable'))
      .mockResolvedValueOnce({ data: { success: true } });
    renderInRouter(<ContactPage />, '/contact');
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Alex Rivera' } });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Excited to connect.' } });

    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not be sent/i);
    expect(screen.queryByText(/Note received/i)).toBeNull();
    expect(screen.getByLabelText<HTMLTextAreaElement>('Message').value).toBe('Excited to connect.');

    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    expect(await screen.findByText(/Note received, Alex Rivera/i)).toBeTruthy();
    expect(post).toHaveBeenLastCalledWith('/contact', {
      name: 'Alex Rivera', email: 'alex@example.com', subject: 'General Studio Inquiry', message: 'Excited to connect.',
    });
  });
});
