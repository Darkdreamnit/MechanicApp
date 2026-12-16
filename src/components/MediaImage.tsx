import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getCachedMediaUrl, isMediaRef, resolveMediaUrl } from '../services/uploadService';

interface MediaImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  fallback?: React.ReactNode;
}

export function MediaImage({
  src,
  alt,
  className = '',
  fallback,
  onError,
  ...rest
}: MediaImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => getCachedMediaUrl(src));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (!src) {
      setResolvedSrc(null);
      setFailed(true);
      return () => {
        active = false;
      };
    }

    if (!isMediaRef(src)) {
      setResolvedSrc(src);
      return () => {
        active = false;
      };
    }

    const cached = getCachedMediaUrl(src);
    if (cached) {
      setResolvedSrc(cached);
      return () => {
        active = false;
      };
    }

    setResolvedSrc(null);
    resolveMediaUrl(src).then((url) => {
      if (!active) return;
      if (url) {
        setResolvedSrc(url);
      } else {
        setFailed(true);
      }
    });

    return () => {
      active = false;
    };
  }, [src]);

  if (failed) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return (
      <div
        role="img"
        aria-label={alt || 'Unavailable photo'}
        className={`flex flex-col items-center justify-center bg-[#0B0D10] text-slate-500 ${className}`}
      >
        <ImageOff className="w-5 h-5" />
      </div>
    );
  }

  if (!resolvedSrc) {
    return (
      <div
        aria-hidden="true"
        className={`bg-[#1A202C] animate-pulse ${className}`}
      />
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={(e) => {
        setFailed(true);
        if (onError) onError(e);
      }}
      {...rest}
    />
  );
}
