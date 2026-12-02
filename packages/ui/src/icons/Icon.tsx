/**
 * <Icon name="bld_walls" size={20} title="Walls" /> — one glyph from the Anno Mundi icon set.
 * The drawing uses currentColor (and --icon-accent for its second tone), so it takes the colour of
 * the text around it. With a title it is announced as an image; without one it is decorative.
 */
import { GENERIC_GLYPH, GLYPHS } from './glyphs.ts';

const escapeXml = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

export function Icon({
  name,
  size = 20,
  title,
  className,
}: {
  name: string;
  size?: number;
  title?: string | undefined;
  className?: string | undefined;
}) {
  const body = GLYPHS[name] ?? GLYPHS[GENERIC_GLYPH] ?? '';
  const labelled = title !== undefined && title !== '';
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      focusable="false"
      data-icon={name}
      {...(labelled ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
      dangerouslySetInnerHTML={{
        __html: (labelled ? `<title>${escapeXml(title)}</title>` : '') + body,
      }}
    />
  );
}
