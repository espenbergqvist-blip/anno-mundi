/**
 * A realm emblem, drawn inline from the same SVG string the map renderers use
 * (`emblemSvg`), so every place shows the identical picture.
 */
import { useMemo } from 'react';
import { emblemSvg, type EmblemSpec } from './emblem.ts';

export interface EmblemProps {
  spec: EmblemSpec;
  /** Pixel size of the square emblem. */
  size: number;
  /** Accessible name; defaults to the emblem's own description. */
  title?: string;
  className?: string;
}

export function Emblem({ spec, size, title, className }: EmblemProps) {
  // The SVG carries its own role and label; strip them so the wrapper is the one accessible image.
  const html = useMemo(
    () =>
      emblemSvg(spec, size)
        .replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true" focusable="false"')
        .replace(/<title>[^<]*<\/title>/, ''),
    [spec, size],
  );
  return (
    <span
      role="img"
      aria-label={title ?? spec.label}
      className={className}
      style={{ display: 'inline-block', width: size, height: size, lineHeight: 0, flex: 'none' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
