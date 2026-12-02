'use client';

import React from 'react';

type LoaderSize = 'sm' | 'md' | 'lg';

const SIZE_VARS: Record<LoaderSize, { size: string; thickness: string }> = {
  sm: { size: '18px', thickness: '2px' },
  md: { size: '32px', thickness: '3px' },
  lg: { size: '44px', thickness: '3px' },
};

export function Loader({
  size = 'md',
  label = 'Loading',
  showLabel = size !== 'sm',
  className = '',
}: {
  size?: LoaderSize;
  label?: string;
  showLabel?: boolean;
  className?: string;
}) {
  const vars = SIZE_VARS[size];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center justify-center gap-2.5 ${className}`}
    >
      <progress
        aria-label={label}
        className="loading-spinner"
        style={
          {
            '--size': vars.size,
            '--thickness': vars.thickness,
          } as React.CSSProperties
        }
      />
      {showLabel && (
        <span className="text-sm font-medium text-gray-400">{label}</span>
      )}
    </div>
  );
}
