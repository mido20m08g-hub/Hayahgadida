import React, { useState } from 'react';
import { Leaf } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel = 'Hayah Gadida',
}) => {
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#0D2E25] text-emerald-50 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="h-8 w-8 opacity-75" strokeWidth={1.5} />
        <span className="mt-2 text-xs font-medium tracking-wide opacity-80">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};
