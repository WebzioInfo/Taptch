import React from 'react';
import { Link } from 'react-router-dom';
import { brandConfig } from '../../config/brand';

export type BrandLogoVariant = 'primary' | 'horizontal' | 'stacked' | 'symbol' | 'monochrome';
export type BrandLogoTheme = 'auto' | 'dark' | 'light';
export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  theme?: BrandLogoTheme;
  size?: BrandLogoSize;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  asLink?: boolean;
  href?: string;
  onClick?: () => void;
}

const SIZE_HEIGHT_CLASS: Record<BrandLogoSize, string> = {
  sm: 'h-5',
  md: 'h-6',
  lg: 'h-7',
  xl: 'h-9',
  '2xl': 'h-11',
};

export function BrandLogo({
  theme = 'auto',
  size = 'md',
  width,
  height,
  className = '',
  asLink = false,
  href = '/',
  onClick,
}: BrandLogoProps) {
  const heightClass = SIZE_HEIGHT_CLASS[size] || SIZE_HEIGHT_CLASS.md;
  const src =
    theme === 'dark'
      ? brandConfig.assets.logoLightUrl || '/assets/brand/taptch-logo-white.png'
      : brandConfig.assets.logoDarkUrl || '/assets/brand/taptch-logo-black.png';

  const imgElement = (
    <img
      src={src}
      alt={brandConfig.name || 'Taptch'}
      width={width}
      height={height}
      className={`${height ? '' : heightClass} w-auto object-contain select-none ${className}`}
      onClick={onClick}
      draggable={false}
    />
  );

  if (asLink) {
    return (
      <Link
        to={href}
        className="inline-flex items-center focus:outline-none"
        aria-label={brandConfig.name || 'Taptch'}
      >
        {imgElement}
      </Link>
    );
  }

  return imgElement;
}
