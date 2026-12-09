import React from 'react';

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
  const dims =
    size === 'lg'
      ? 'w-24 h-24 sm:w-28 sm:h-28 rounded-sm p-1.5'
      : size === 'md'
        ? 'w-12 h-12 rounded-sm p-1'
        : 'w-9 h-9 rounded-sm p-0.5';

  const outerRing =
    size === 'lg'
      ? 'border border-[#D4A43A]/60 bg-[#05070B] shadow-[0_0_28px_rgba(212,164,58,0.16)]'
      : 'border border-[#D4A43A]/45 bg-[#05070B]';

  return (
    <div
      role="img"
      aria-label={alt}
      className={`relative ${dims} ${outerRing} shrink-0 flex items-center justify-center select-none ${className}`}
    >
      {size === 'lg' && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 border-t border-l border-[#D4A43A]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 border-t border-r border-[#D4A43A]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b border-l border-[#D4A43A]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -right-1 w-2.5 h-2.5 border-b border-r border-[#D4A43A]"
          />
        </>
      )}
      <div
        className={`w-full h-full rounded-[2px] border border-[#D4A43A]/25 bg-black flex items-center justify-center overflow-hidden ${
          size === 'lg' ? 'p-1.5' : 'p-0.5'
        }`}
      >
        <img
          src="/assets/aistudio/Coat_of_arms_of_Morocco_dark.png"
          alt={alt}
          className="w-full h-full object-contain select-none drop-shadow-[0_0_8px_rgba(212,164,58,0.22)]"
        />
      </div>
    </div>
  );
};
