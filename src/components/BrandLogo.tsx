import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

interface BrandLogoProps {
  variant?: 'constellation' | 'portal';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'constellation',
  className = 'h-11 w-auto',
}) => {
  if (variant === 'portal') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 420 100"
        className={className}
        aria-label="CALIFORNIA Libros & Manga"
      >
        <defs>
          <linearGradient id="calGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#241B36" />
            <stop offset="60%" stopColor="#7956D8" />
            <stop offset="100%" stopColor="#FF7085" />
          </linearGradient>
          <linearGradient id="starGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF7085" />
            <stop offset="100%" stopColor="#FFA8B6" />
          </linearGradient>
        </defs>
        <g transform="translate(10, 10)">
          <path
            d="M 40 68 C 24 64 8 68 8 68 L 8 20 C 18 20 30 16 40 24 Z"
            fill="url(#calGrad)"
            opacity="0.95"
          />
          <path
            d="M 44 24 C 54 16 66 20 76 20 L 76 68 C 76 68 60 64 44 68 Z"
            fill="#7956D8"
            opacity="0.9"
          />
          <line
            x1="42"
            y1="20"
            x2="42"
            y2="72"
            stroke="#FF7085"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M 42 22 Q 22 8 16 14"
            stroke="#7956D8"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 42 22 Q 62 8 68 14"
            stroke="#FF7085"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 42 2 L 44.5 10 L 52 12 L 44.5 14 L 42 22 L 39.5 14 L 32 12 L 39.5 10 Z"
            fill="url(#starGrad)"
          />
          <circle cx="20" cy="10" r="1.5" fill="#FF7085" />
          <circle cx="64" cy="8" r="2" fill="#7956D8" />
        </g>
        <text
          x="104"
          y="52"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontSize="34"
          fontWeight="900"
          letterSpacing="4"
          className="fill-[#241B36] dark:fill-[#FBF9F5]"
        >
          CALIFORNIA
        </text>
        <text
          x="106"
          y="74"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontSize="11"
          fontWeight="700"
          letterSpacing="2.8"
          className="fill-[#7956D8] dark:fill-[#C4B0FF]"
        >
          LIBROS &amp; MANGA • PERÚ
        </text>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 450 130"
      className={className}
      aria-label="CALIFORNIA Libros & Manga"
    >
      <g transform="translate(10, 8)">
        <polygon
          points="55,10 63,35 88,38 68,52 75,76 55,62 35,76 42,52 22,38 47,35"
          fill="none"
          stroke="#FF7085"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon
          points="55,0 67,26 95,26 73,44 82,72 55,56 28,72 37,44 15,26 43,26"
          fill="none"
          stroke="#7956D8"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <line
          x1="55"
          y1="0"
          x2="72"
          y2="28"
          stroke="#FF7085"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="72"
          y1="28"
          x2="88"
          y2="10"
          stroke="#FF7085"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="55" cy="0" r="4.5" fill="#7956D8" />
        <circle cx="72" cy="28" r="4.5" fill="#FF7085" />
        <circle cx="88" cy="10" r="4" fill="#FF7085" />
        <circle cx="28" cy="72" r="4" fill="#FF7085" />
        <line
          x1="28"
          y1="72"
          x2="42"
          y2="52"
          stroke="#FF7085"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <g transform="translate(23, 20)">
          <path
            d="M 32 46 C 20 43 7 46 7 46 L 7 14 C 15 14 24 10 32 17 Z"
            className="fill-[#FFFFFF] dark:fill-[#1b1233] stroke-[#241B36] dark:stroke-[#e8ddff]"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M 32 40 C 22 38 12 40 12 40 L 12 18 C 18 18 25 15 32 21 Z"
            fill="none"
            stroke="#7956D8"
            strokeWidth="1.8"
          />
          <path
            d="M 32 17 C 40 10 49 14 57 14 L 57 46 C 57 46 44 43 32 46 Z"
            className="fill-[#FFFFFF] dark:fill-[#1b1233] stroke-[#241B36] dark:stroke-[#e8ddff]"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M 32 21 C 39 15 46 18 52 18 L 52 40 C 52 40 42 38 32 40 Z"
            fill="none"
            stroke="#7956D8"
            strokeWidth="1.8"
          />
          <line
            x1="32"
            y1="16"
            x2="32"
            y2="48"
            stroke="#FF7085"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g transform="translate(130, 26)">
        <text
          x="0"
          y="38"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontWeight="900"
          fontSize="34"
          letterSpacing="4"
          className="fill-[#241B36] dark:fill-[#FBF9F5]"
        >
          CALIFORNIA
        </text>
        <text
          x="2"
          y="65"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontWeight="600"
          fontSize="12"
          letterSpacing="1.2"
          className="fill-[#7956D8] dark:fill-[#C4B0FF]"
          fontStyle="italic"
        >
          “Cada página, un nuevo universo”
        </text>
        <rect x="2" y="78" width="60" height="3" rx="1.5" fill="#FF7085" />
        <text
          x="70"
          y="81"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontWeight="700"
          fontSize="9.5"
          letterSpacing="2"
          className="fill-[#241B36] dark:fill-[#cec0e4]"
          opacity="0.7"
        >
          LIBROS &amp; MANGA
        </text>
      </g>
    </svg>
  );
};

interface CoverImageProps {
  src: string;
  alt: string;
  title?: string;
  className?: string;
}

export const CoverImage: React.FC<CoverImageProps> = ({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
}) => {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  if (errored || !src) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#241b36] via-[#6844c7]/80 to-[#e1596f]/70 flex flex-col items-center justify-center p-3 text-center text-white">
        <BookOpen className="w-7 h-7 mb-1.5 opacity-90" />
        {title && (
          <span className="text-[11px] font-bold leading-tight line-clamp-3">
            {title}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};

interface AvatarImageProps {
  src?: string;
  name: string;
  className?: string;
  textClassName?: string;
}

export const AvatarImage: React.FC<AvatarImageProps> = ({
  src,
  name,
  className = 'w-8 h-8 rounded-full',
  textClassName = 'text-[11px]',
}) => {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  const initials = React.useMemo(() => {
    const parts = (name || 'US').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return (parts[0] || 'US').slice(0, 2).toUpperCase();
  }, [name]);

  if (!src || errored) {
    return (
      <div
        aria-label={name}
        className={`${className} bg-[#6844c7] dark:bg-[#7956d8] text-white font-bold flex items-center justify-center shrink-0 select-none ${textClassName}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${className} object-cover shrink-0 bg-[#efeeea] dark:bg-[#241b36]`}
    />
  );
};
