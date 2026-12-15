import React from 'react';

interface BrandLogoProps {
  dark?: boolean;
  logoUrl?: string;
  siteName?: string;
}

export function BrandLogo({
  dark = false,
  logoUrl,
  siteName = 'BIO-PEP',
}: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={`${siteName} logo`}
          referrerPolicy="no-referrer"
          className="h-8 w-8 object-contain"
        />
      ) : (
        <svg
          width="30"
          height="30"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect
            width="36"
            height="36"
            rx="4"
            fill={dark ? '#07558C' : '#07558C'}
          />
          <path
            d="M12.5 8.5C12.5 13 23.5 13.5 23.5 18C23.5 22.5 12.5 23 12.5 27.5"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M23.5 8.5C23.5 13 12.5 13.5 12.5 18C12.5 22.5 23.5 23 23.5 27.5"
            stroke="#A3C4DC"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12.5" cy="9" r="2" fill="#FFFFFF" />
          <circle cx="23.5" cy="9" r="2" fill="#FFFFFF" />
          <circle cx="18" cy="18" r="2.2" fill="#FFFFFF" />
          <circle cx="12.5" cy="27" r="2" fill="#FFFFFF" />
          <circle cx="23.5" cy="27" r="2" fill="#FFFFFF" />
        </svg>
      )}
      <span
        className={`font-display text-lg font-extrabold tracking-tight ${
          dark ? 'text-white' : 'text-[#111111]'
        }`}
      >
        {siteName}
      </span>
    </span>
  );
}
