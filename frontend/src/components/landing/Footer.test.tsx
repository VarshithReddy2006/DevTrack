import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Footer } from './Footer';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.hash}`}</div>;
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/docs" element={<section id="concept-flows">Concept flows</section>} />
        <Route path="*" element={<div>Page</div>} />
      </Routes>
      <Footer />
      <LocationProbe />
    </MemoryRouter>,
  );

describe('Footer links', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    // framer-motion's whileInView needs IntersectionObserver, which jsdom lacks.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => cleanup());

  it('lists Journal only once', () => {
    renderAt('/about');
    expect(screen.getAllByRole('link', { name: 'Journal' })).toHaveLength(1);
  });

  it('maps Concept Flows and Resume Intelligence to their docs sections', () => {
    renderAt('/about');
    expect(screen.getByRole('link', { name: 'Concept Flows' }).getAttribute('href')).toBe('/docs#concept-flows');
    expect(screen.getByRole('link', { name: 'Resume Intelligence' }).getAttribute('href')).toBe(
      '/docs#projects-and-readiness',
    );
  });

  it('navigates from another page and scrolls to the section', () => {
    renderAt('/about');
    fireEvent.click(screen.getByRole('link', { name: 'Concept Flows' }));
    expect(screen.getByTestId('location').textContent).toBe('/docs#concept-flows');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('scrolls again when already on the target page', () => {
    renderAt('/docs#concept-flows');
    scrollIntoView.mockClear();
    fireEvent.click(screen.getByRole('link', { name: 'Concept Flows' }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
