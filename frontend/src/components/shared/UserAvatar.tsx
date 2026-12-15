// ============================================================================
// UserAvatar.tsx — Consistent User Identity Avatar across DevTrack
// ============================================================================

import React, { useEffect, useState } from 'react';
import { cn } from '../../lib/design-system/tokens.css';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'rounded';
  className?: string;
  imageClassName?: string;
  textClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-[84px] h-[84px] text-[32px]',
};

const SHAPE_CLASSES: Record<NonNullable<UserAvatarProps['shape']>, string> = {
  circle: 'rounded-full',
  rounded: 'rounded-xl',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name,
  alt,
  size = 'sm',
  shape = 'rounded',
  className,
  imageClassName,
  textClassName,
}) => {
  const [hasError, setHasError] = useState(false);
  const trimmedSrc = typeof src === 'string' ? src.trim() : '';

  useEffect(() => {
    setHasError(false);
  }, [trimmedSrc]);

  const initial = (name?.trim() || 'D').charAt(0).toUpperCase();
  const showImage = Boolean(trimmedSrc) && !hasError;

  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden shrink-0 select-none',
        'bg-gradient-to-br from-[#0F766E] to-[#10B981] text-white font-bold',
        SIZE_CLASSES[size],
        SHAPE_CLASSES[shape],
        className
      )}
    >
      {showImage ? (
        <img
          src={trimmedSrc}
          alt={alt || `${name?.trim() || 'User'} avatar`}
          onError={() => setHasError(true)}
          className={cn('w-full h-full object-cover', imageClassName)}
        />
      ) : (
        <span aria-hidden={!alt} className={cn('leading-none tracking-tight', textClassName)}>
          {initial}
        </span>
      )}
    </div>
  );
};
