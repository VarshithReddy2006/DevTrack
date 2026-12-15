import React from 'react';

export const BrandMark: React.FC<{ className?: string; size?: number }> = ({
  className = 'w-8 h-8',
  size,
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    className={size ? undefined : className}
    aria-hidden="true"
  >
    <path
      d="M16 3L27.5 9.6V22.4L16 29L4.5 22.4V9.6L16 3Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M16 3V16M16 16L27.5 9.6M16 16L4.5 9.6M16 16V29"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.72"
    />
    <circle cx="16" cy="16" r="2.2" fill="url(#devtrack-mark-grad)" />
    <defs>
      <linearGradient id="devtrack-mark-grad" x1="13.8" y1="13.8" x2="18.2" y2="18.2" gradientUnits="userSpaceOnUse">
        <stop stopColor="#0F766E" />
        <stop offset="1" stopColor="#10B981" />
      </linearGradient>
    </defs>
  </svg>
);
