import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getCachedMediaUrl, isMediaRef, isSafeImageUrl, resolveMediaUrl } from '../services/uploadService';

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
  const [triedCacheFallback, setTriedCacheFallback] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrlToRevoke: string | null = null;
    setFailed(false);
    setTriedCacheFallback(false);

    if (!src || !isSafeImageUrl(src)) {
      setResolvedSrc(null);
      setFailed(true);
      return () => {
        active = false;
      };
    }

    if (!isMediaRef(src)) {
      if (typeof navigator !== 'undefined' && !navigator.onLine && src.startsWith('http') && 'caches' in window) {
        setResolvedSrc(src);
        window.caches
          .open('wrenchit-cloud-media')
          .then((cache) => cache.match(src))
          .then((resp) => (resp && resp.type !== 'opaque' ? resp.blob() : null))
          .then((blob) => {
            if (!active || !blob || blob.size === 0) return;
            objectUrlToRevoke = URL.createObjectURL(blob);
            setTriedCacheFallback(true);
            setResolvedSrc(objectUrlToRevoke);
          })
          .catch(() => {
            // Keep remote src and let SW/img handle it
          });
      } else {
        setResolvedSrc(src);
      }

      return () => {
        active = false;
        if (objectUrlToRevoke) {
          URL.revokeObjectURL(objectUrlToRevoke);
        }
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
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [src]);

  useEffect(() => {
    return () => {
      if (resolvedSrc && resolvedSrc.startsWith('blob:')) {
        URL.revokeObjectURL(resolvedSrc);
      }
    };
  }, [resolvedSrc]);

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

  if (!resolvedSrc || !isSafeImageUrl(resolvedSrc)) {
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
        if (!triedCacheFallback && src.startsWith('http') && typeof window !== 'undefined' && 'caches' in window) {
          setTriedCacheFallback(true);
          window.caches
            .open('wrenchit-cloud-media')
            .then((cache) => cache.match(src))
            .then((resp) => (resp && resp.type !== 'opaque' ? resp.blob() : null))
            .then((blob) => {
              if (blob && blob.size > 0) {
                setResolvedSrc(URL.createObjectURL(blob));
              } else {
                setFailed(true);
                if (onError) onError(e);
              }
            })
            .catch(() => {
              setFailed(true);
              if (onError) onError(e);
            });
          return;
        }
        setFailed(true);
        if (onError) onError(e);
      }}
      {...rest}
    />
  );
}
