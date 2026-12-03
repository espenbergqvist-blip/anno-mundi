/**
 * An event picture, drawn inline from `eventPictureSvg`. It scales to the width of its
 * container (aspect 420 : 200) and carries no animation.
 */
import { useMemo } from 'react';
import { eventPictureSvg } from './illustration.ts';
import type { EventPicture as Pic } from './settings.ts';
import styles from '../ui.module.css';

export function EventPicture({ picture, title }: { picture: Pic; title: string }) {
  const html = useMemo(
    () =>
      eventPictureSvg(picture, 420)
        .replace(/ width="\d+" height="\d+"/, ' width="100%" height="100%"')
        .replace(' role="img"', ' aria-hidden="true" focusable="false"'),
    [picture],
  );
  return (
    <div
      className={styles.eventPicture}
      role="img"
      aria-label={title}
      data-testid="event-picture"
      data-scene={picture.scene}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
