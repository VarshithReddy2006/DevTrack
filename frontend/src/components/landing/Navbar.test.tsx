import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from './Navbar';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.hash}`}</div>;
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Navbar />
      <Routes>
        <Route path="/" element={<section id="path">Path section</section>} />
        <Route path="*" element={<div>Subpage</div>} />
      </Routes>
      <LocationProbe />
    </MemoryRouter>,
  );

describe('Navbar section navigation', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => cleanup());

  it('navigates from a subpage to the homepage section hash and scrolls to it', () => {
    renderAt('/about');

    fireEvent.click(screen.getAllByRole('button', { name: 'Path' })[0]);

    expect(screen.getByTestId('location').textContent).toBe('/#path');
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it('scrolls to the section on the homepage without changing the route', () => {
    renderAt('/');

    fireEvent.click(screen.getAllByRole('button', { name: 'Path' })[0]);

    expect(screen.getByTestId('location').textContent).toBe('/');
    expect(scrollIntoView).toHaveBeenCalled();
  });
});
