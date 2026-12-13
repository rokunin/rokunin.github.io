import { expect, test } from 'vitest';
import { defaultVideo, readVideo } from './videoSettings.ts';

test('desktop, phone and reduced motion defaults', () => {
  expect(defaultVideo(false, false)).toMatchObject({ enabled: true, mirror: true, ao: true, beams: true, rain: true });
  expect(defaultVideo(true, true)).toMatchObject({ enabled: true, mirror: false, ao: false, beams: false, rain: false });
});
test('restore only valid preferences and preserve mirror choice when the ground is dry', () => {
  const defaults = defaultVideo(true, false);
  const saved = { ...defaults, mode: 'Neon', wet: false, mirror: true, enabled: false };
  expect(readVideo(JSON.stringify(saved), defaults)).toEqual(saved);
  expect(readVideo('{"mode":"Bad","wet":"false","other":1,"rain":false}', defaults)).toEqual({ ...defaults, rain: false });
  for (const bad of [null, '{}', '???']) expect(readVideo(bad, defaults)).toEqual(defaults);
});
