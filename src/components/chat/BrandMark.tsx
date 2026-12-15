import React from 'react';

/** Emblema "·y" da Syngular (mesmo desenho do favicon), na cor de destaque. */
export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
    <circle cx="8" cy="11" r="3.2" />
    <path d="M12.5 10.5H16.2L18.8 17.8L21.4 10.5H25.1L20.6 21.2C19.6 23.6 18.3 25.2 16.7 26.1C15.2 27 13.3 27.2 11.2 26.8V23.7C12.4 23.9 13.4 23.8 14.2 23.4C15 22.9 15.6 22 16.1 20.7L12.5 10.5Z" />
  </svg>
);

const tileSizes = {
  sm: 'h-6 w-6 rounded-md',
  md: 'h-8 w-8 rounded-lg',
  lg: 'h-11 w-11 rounded-xl',
};

/** Emblema dentro de um quadrado com fundo lilás claro (escuro: violeta translúcido). */
export const BrandTile: React.FC<{ size?: keyof typeof tileSizes }> = ({ size = 'md' }) => (
  <span
    className={`grid shrink-0 place-items-center bg-syngular-purple-light text-syngular-purple dark:bg-violet-500/15 dark:text-violet-300 ${tileSizes[size]}`}
  >
    <BrandMark className="h-[70%] w-[70%]" />
  </span>
);
