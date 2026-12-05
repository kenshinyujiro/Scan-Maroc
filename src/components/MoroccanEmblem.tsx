import React, { useState } from 'react';
import coatOfArmsImg from '../assets/images/moroccan_coat_arms_1796417648992.jpg';

interface MoroccanEmblemProps {
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
  className?: string;
}

export const MoroccanEmblem: React.FC<MoroccanEmblemProps> = ({
  size = 'sm',
  alt = 'Armoiries du Royaume du Maroc — AtlasSat Maroc',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'lg'
      ? 'w-24 h-24 sm:w-28 sm:h-28 rounded-xl'
      : size === 'md'
        ? 'w-12 h-12 rounded-lg'
        : 'w-8 h-8 rounded-md';

  if (imgError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${dims} shrink-0 bg-[#0B0F17] border border-amber-500/40 flex items-center justify-center ${className}`}
      >
        <svg viewBox="0 0 48 48" className="w-3/4 h-3/4" aria-hidden="true">
          <path
            d="M24 5L38 11V24C38 33 31.5 39.5 24 43C16.5 39.5 10 33 10 24V11L24 5Z"
            fill="#991B1B"
            stroke="#F59E0B"
            strokeWidth="2.2"
          />
          <polygon
            points="24,14 26.8,22.2 35.4,22.2 28.4,27.2 31,35.4 24,30.4 17,35.4 19.6,27.2 12.6,22.2 21.2,22.2"
            fill="none"
            stroke="#10B981"
            strokeWidth="2"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 overflow-hidden bg-[#07090E] border border-amber-500/35 flex items-center justify-center ${className}`}
    >
      <img
        src={coatOfArmsImg}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover select-none"
      />
    </div>
  );
};
