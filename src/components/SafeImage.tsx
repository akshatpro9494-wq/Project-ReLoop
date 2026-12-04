import React, { useState } from 'react';
import { Leaf } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[4/3]',
}) => {
  const [failedSource, setFailedSource] = useState<string>();

  if (!src || src === failedSource) {
    return (
      <div
        className={`${aspectClassName} w-full bg-[#EFECE1] border border-[#242D28]/10 flex flex-col items-center justify-center p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-6 h-6 text-[#287A50]/70 mb-2" aria-hidden="true" />
        <span className="text-xs text-[#55615A] line-clamp-2 max-w-[18ch]">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} w-full overflow-hidden bg-[#EFECE1] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailedSource(src)}
        decoding="async"
        className="w-full h-full object-cover transition-transform duration-300 ease-out"
      />
    </div>
  );
};
