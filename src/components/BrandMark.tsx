import React from 'react';

export const BrandMark: React.FC<{ variant?: 'light' | 'dark'; className?: string }> = ({
  variant = 'dark',
  className = 'w-7 h-7',
}) => {
  const primary = variant === 'light' ? '#F7F6EF' : '#163D2B';
  const accent = variant === 'light' ? '#CDE89A' : '#287A50';
  const center = variant === 'light' ? '#287A50' : '#92785C';

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M64 22C40.804 22 22 40.804 22 64C22 77.56 28.42 89.61 38.38 97.28"
        stroke={primary}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M64 106C87.196 106 106 87.196 106 64C106 50.44 99.58 38.39 89.62 30.72"
        stroke={accent}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M77 22L89.5 31L83 45"
        stroke={accent}
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M51 106L38.5 97L45 83"
        stroke={primary}
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="64" cy="64" r="10" fill={center} />
    </svg>
  );
};
