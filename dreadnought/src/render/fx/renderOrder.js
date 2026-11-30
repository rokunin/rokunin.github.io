// Draw order of the transparent effects. The launch site plate is itself transparent at
// renderOrder 1 and writes no depth, so everything lying on or above it must draw later.
export const RENDER_ORDER = Object.freeze({
  scorch: 2, // decal on top of the site plate
  smoke: 3, // ground blast and trail particles
  plumes: 4, // additive fire glows through the smoke
  aero: 5,
});
