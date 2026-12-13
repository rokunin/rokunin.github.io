export const lighting = ['Storm', 'Sunset', 'Neon'] as const;
export type Light = typeof lighting[number];

export function defaultVideo(mobile: boolean, reduced: boolean) {
  return {
    enabled: true, mode: 'Storm' as Light, wet: true, mirror: !mobile,
    rain: !reduced, lamps: true, beams: !mobile, ao: !mobile, ink: true, paint: true,
  };
}
export type Video = ReturnType<typeof defaultVideo>;

// Use only known booleans and palettes, including after an upgrade or a bad save.
export function readVideo(raw: string | null, defaults: Video): Video {
  const values = { ...defaults };
  try {
    const saved = JSON.parse(raw);
    if (lighting.includes(saved?.mode)) values.mode = saved.mode;
    for (const k of Object.keys(values) as (keyof Video)[]) {
      if (k !== 'mode' && typeof saved?.[k] === 'boolean') values[k] = saved[k];
    }
  } catch { /* use defaults */ }
  return values;
}
