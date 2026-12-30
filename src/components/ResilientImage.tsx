import { useState, ImgHTMLAttributes } from 'react';
import { Shirt } from 'lucide-react';
import imageManifest from '../generated/imageManifest.json';

interface ManifestEntry {
  k: string;
  w: number;
  h: number;
  s: number[];
}

const manifestMap = imageManifest as Record<string, ManifestEntry>;

interface ResilientImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  fallbackTitle?: string;
  sizes?: string;
}

export function ResilientImage({
  src,
  alt,
  fallbackTitle,
  className = '',
  sizes = '(max-width: 640px) 94vw, (max-width: 1024px) 48vw, 33vw',
  decoding,
  width,
  height,
  ...rest
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#F3F2EF] to-[#E7E5DF] text-[#63625E] p-6 text-center ${className}`}
      >
        <Shirt className="w-7 h-7 stroke-[1.5]" aria-hidden="true" />
        <span className="text-xs font-medium tracking-wide uppercase">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  const entry = manifestMap[src];
  const resolvedDecoding = decoding ?? 'async';

  if (!entry) {
    return (
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        decoding={resolvedDecoding}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
        {...rest}
      />
    );
  }

  const avifSrcSet = entry.s
    .map((w) => `/assets/opt/${entry.k}-${w}.avif ${w}w`)
    .join(', ');
  const webpSrcSet = entry.s
    .map((w) => `/assets/opt/${entry.k}-${w}.webp ${w}w`)
    .join(', ');
  const defaultWebp = `/assets/opt/${entry.k}-${entry.s[entry.s.length - 1]}.webp`;

  return (
    <picture className="contents">
      <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />
      <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
      <img
        src={defaultWebp}
        alt={alt}
        width={width ?? entry.w}
        height={height ?? entry.h}
        sizes={sizes}
        decoding={resolvedDecoding}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
        {...rest}
      />
    </picture>
  );
}
