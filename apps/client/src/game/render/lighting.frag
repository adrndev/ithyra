precision highp float;
// Pixi declares undeclared samplers lowp; on phones that quantizes the shore-distance/mask data.
precision highp sampler2D;
// World lighting pass at low resolution: ambient + point lights with tile shadows, water.
// Input texture = unlit world (albedo). Tile data: R = occluder, G = water.
// Water field (per world pixel, from loadMap): R = px to shore (0 = land), G = px run to north shore.
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform sampler2D uTiles;
uniform sampler2D uWater;
uniform sampler2D uMask;  // entities drawn this frame (alpha): no water/puddle look on them
uniform vec2 uMaskSize;   // canvas size in px
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;

uniform vec2 uCam;        // world position of screen pixel (0,0)
uniform vec2 uMapTiles;   // map size in tiles
uniform float uTileSize;
uniform vec3 uAmbient;
uniform float uTime;
uniform float uShadows;
uniform float uReflections;
uniform float uLightCount;
uniform float uSaturation; // applied to the ambient-lit part only, so lights keep their color at night
uniform vec4 uLights[64]; // per light: (x, y, radius, intensity), (r, g, b, haze strength)
// World systems (Phase 9)
uniform vec4 uSun;       // direction shadows fall (xy), length px, strength 0..1
uniform float uClouds;   // cloud cover → scrolling cloud shadows
uniform vec2 uWind;      // accumulated wind offset, px
uniform float uFog;
uniform vec3 uFogColor;
uniform float uWet;      // ground wetness → darker ground and puddles
uniform float uRain;     // ripples in puddles and water
uniform vec4 uRipples[8]; // fish rings: (x, y, age s, strength)
uniform float uRippleCount;

const int MAX_LIGHTS = 32;
const float BANDS = 8.0;

vec4 tileAt(vec2 t) {
  if (t.x < 0.0 || t.y < 0.0 || t.x >= uMapTiles.x || t.y >= uMapTiles.y) return vec4(0.0);
  return texture(uTiles, (t + 0.5) / uMapTiles);
}

// No sin(): mobile GPUs evaluate sin of large arguments coarsely, so a sin hash turns into
// blocks that blink as time-driven inputs grow (tablet flicker). Hoskins' hash12 is stable.
// Round occluders (rocks) are a disc inside their tile, not the whole tile.
vec2 discAt(vec2 t) { return (t + vec2(0.5, 0.6)) * uTileSize; }
const float DISC_R = 6.0;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Ordered 4×4 dither threshold for a pixel: banded colors with crisp, pixel-art transitions.
// (Arithmetic form: Pixi compiles filters as GLSL ES 1.00, which has no array constructors.)
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

float fbm(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.03 + 17.0) * 0.3 + noise(p * 4.1 + 41.0) * 0.15;
}

// Sun shadow: walk from the pixel toward the sun in ≤2 px steps (so edges stay straight lines);
// any wall within the shadow length shades it. Round occluders (rocks) only block their disc.
float sunShadow(vec2 w) {
  if (uSun.w <= 0.0) return 0.0;
  int n = int(ceil(uSun.z / 2.0));
  for (int i = 1; i <= 20; i++) {
    if (i > n) break;
    vec2 q = w - uSun.xy * uSun.z * float(i) / float(n);
    vec2 t = floor(q / uTileSize);
    vec4 d = tileAt(t);
    if (d.r < 0.5) continue;
    if (d.b < 0.5 || distance(q, discAt(t)) < DISC_R) return uSun.w;
  }
  return 0.0;
}

bool blocks(vec2 cell, vec2 a, vec2 b) {
  vec4 d = tileAt(cell);
  if (d.r < 0.5) return false;
  if (d.b < 0.5) return true;
  // Segment a-b against the disc.
  vec2 c = discAt(cell);
  vec2 ab = b - a;
  float k = clamp(dot(c - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  return distance(a + ab * k, c) < DISC_R;
}

// Grid walk (Amanatides-Woo) between the light's tile and the pixel's tile; both end tiles are
// skipped so walls facing a light are lit and torches on walls still shine.
bool reaches(vec2 a, vec2 b) {
  vec2 p = a / uTileSize;
  vec2 q = b / uTileSize;
  vec2 cell = floor(p);
  vec2 end = floor(q);
  if (cell == end) return true;
  if (blocks(end, a, b)) return false; // a rock shades the rest of its own tile
  vec2 d = q - p;
  vec2 st = sign(d);
  vec2 tDelta = 1.0 / max(abs(d), vec2(1e-6));
  vec2 tMax = (st * (cell - p) + max(st, 0.0)) * tDelta;
  if (st.x == 0.0) tMax.x = 1e9;
  if (st.y == 0.0) tMax.y = 1e9;
  for (int i = 0; i < 64; i++) {
    if (tMax.x < tMax.y) { tMax.x += tDelta.x; cell.x += st.x; }
    else { tMax.y += tDelta.y; cell.y += st.y; }
    if (cell == end) return true;
    if (blocks(cell, a, b)) return false;
  }
  return true;
}

// A wall pixel is lit when the open tile in front of it (on the light's side) is reachable;
// otherwise rays grazing along a wall row would shadow the wall's own neighbors.
bool wallLit(vec2 lp, vec2 tile) {
  vec2 dir = lp - (tile + 0.5) * uTileSize;
  if (floor(lp / uTileSize) == tile) return true; // light mounted on this wall
  vec2 st = sign(dir);
  vec2 nx = tile + vec2(st.x, 0.0);
  vec2 ny = tile + vec2(0.0, st.y);
  vec2 nd = tile + st; // corner pillars face the light diagonally
  return (st.x != 0.0 && tileAt(nx).r < 0.5 && reaches(lp, (nx + 0.5) * uTileSize))
      || (st.y != 0.0 && tileAt(ny).r < 0.5 && reaches(lp, (ny + 0.5) * uTileSize))
      || (st.x != 0.0 && st.y != 0.0 && tileAt(nd).r < 0.5 && reaches(lp, (nd + 0.5) * uTileSize));
}

// Returns point-light contribution (ambient excluded); `haze` gets the additive in-air glow.
vec3 lightAt(vec2 w, vec2 tile, bool wall, out vec3 haze) {
  vec3 sum = vec3(0.0);
  haze = vec3(0.0);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (float(i) >= uLightCount) break;
    vec4 a = uLights[i * 2];
    vec4 c = uLights[i * 2 + 1];
    float d = distance(w, a.xy);
    if (d >= a.z) continue;
    float lin = 1.0 - d / a.z;
    // Faint stepped texture on an otherwise smooth falloff (user found hard rings too sharp).
    float f = mix(floor(lin * lin * BANDS + 0.5) / BANDS, lin * lin, 0.75); // mostly smooth, faint pixel banding
    if (f <= 0.0) continue;
    if (uShadows > 0.5 && !(wall ? wallLit(a.xy, tile) : reaches(a.xy, w))) continue;
    // Hot, whitish core fading to a deeper, more saturated edge color.
    vec3 lc = mix(c.rgb * c.rgb, mix(c.rgb, vec3(1.0, 0.96, 0.88), 0.3), lin);
    sum += lc * a.w * f;
    haze += lc * a.w * lin * lin * lin * 0.4 * c.a;
  }
  return sum;
}

void main() {
  vec2 screen = vTextureCoord * uInputSize.xy + uOutputFrame.xy;
  vec2 w = floor(screen) + uCam + 0.5; // world pixel center
  vec4 albedo = texture(uTexture, vTextureCoord);
  vec3 col = albedo.rgb;
  float sparkle = 0.0;
  float glint = 0.0;

  vec2 tile = floor(w / uTileSize);
  vec4 here = tileAt(tile);
  bool ground = here.r < 0.5 || (here.b > 0.5 && distance(w, discAt(tile)) >= DISC_R);
  vec3 haze;
  vec3 light = lightAt(w, tile, !ground, haze);
  vec2 mapPx = uMapTiles * uTileSize;
  // Pixels covered by a character/prop show the sprite, not the ground under it.
  bool onSprite = texture(uMask, screen / uMaskSize).a > 0.5;
  vec4 wf = onSprite || (w.x < 0.0 || w.y < 0.0 || w.x >= mapPx.x || w.y >= mapPx.y)
    ? vec4(0.0) : texture(uWater, w / mapPx);
  // Bank top: a 1 px light lip on land right above water (the edge the ground drops from).
  if (!onSprite && wf.r == 0.0 && w.y + 1.0 < mapPx.y && texture(uWater, (w + vec2(0.0, 1.0)) / mapPx).r > 0.0)
    col *= 1.18;
  // The surface sits BANK px below the ground: the north shore shows the bank's earth face.
  const float BANK = 5.0;
  float up = wf.g > 0.99 ? 1e3 : wf.g * 255.0 - 0.5;
  bool bankFace = wf.r > 0.0 && up < BANK;
  if (bankFace) {
    // Face color = the ground just above, darkened and pulled toward wet earth; strata rows,
    // darker toward the waterline.
    vec2 ls = vec2(w.x, w.y - up - 1.0) - uCam;
    vec3 land = texture(uTexture, (ls - uOutputFrame.xy) * uInputSize.zw).rgb;
    float k = up / BANK;
    col = mix(land * 0.6, vec3(0.3, 0.22, 0.15), 0.6) * (1.0 - 0.45 * k);
    if (mod(floor(up) + floor(w.x / 5.0 + noise(vec2(w.x * 0.2, 1.0)) * 2.0), 3.0) < 0.5) col *= 0.8;
    if (up < 1.0) col = land * 0.72; // ground overhang
  } else if (wf.r > 0.0) {
    float T = uTileSize;
    // Distance to the waterline: the bank foot on the north, the shore elsewhere.
    float shore = min(wf.r * 255.0 - 0.5, up - BANK);
    up -= BANK;
    float depth = clamp(shore / (2.5 * T), 0.0, 1.0);
    // Four depth bands (turquoise rim → deep blue), dithered where they meet.
    float band = clamp(floor(depth * 3.0 + 0.6 + (bayer4(w) - 0.5) * 0.45), 0.0, 3.0);
    vec3 water = band < 0.5 ? vec3(0.17, 0.44, 0.5) : band < 1.5 ? vec3(0.11, 0.32, 0.44)
      : band < 2.5 ? vec3(0.06, 0.19, 0.33) : vec3(0.03, 0.11, 0.24);
    col = mix(col, water, 0.9);
    // Drifting wave dashes on 2 px rows: light crests, darker troughs.
    float row = floor(w.y / 2.0);
    float crest = noise(vec2(w.x * 0.07 + uTime * 0.25, row * 0.45 + uTime * 0.05)) * 0.6
                + noise(vec2(w.x * 0.05 - uTime * 0.18 + 13.0, row * 0.4 - 7.0)) * 0.4;
    if (crest > 0.7) col += vec3(0.08, 0.13, 0.14) * (1.0 - depth * 0.4);
    else if (crest < 0.3) col *= 0.88;

    // Mirror whatever stands on the north shore (mirror line = top of the bank),
    // with a pixel-snapped horizontal wobble.
    if (uReflections > 0.5 && up < 999.0) {
      float wave = floor((noise(vec2(w.y * 0.35, uTime * 1.3)) - 0.5) * 3.0 + 0.5);
      vec2 rs = vec2(w.x + wave, w.y - 2.0 * up - BANK) - uCam;
      vec2 ruv = (rs - uOutputFrame.xy) * uInputSize.zw;
      vec2 maxUv = uOutputFrame.zw * uInputSize.zw;
      if (all(greaterThanEqual(ruv, vec2(0.0))) && all(lessThan(ruv, maxUv))) {
        vec4 r = texture(uTexture, ruv);
        float fade = (1.0 - clamp(up / (4.0 * T), 0.0, 1.0)) * 0.5;
        col = mix(col, r.rgb * vec3(0.6, 0.8, 0.95), fade * r.a);
      }
    }

    // Fish rings: thin ellipses (squashed for the top-down view) spreading and fading.
    for (int i = 0; i < 8; i++) {
      if (float(i) >= uRippleCount) break;
      vec4 r = uRipples[i];
      vec2 d = w - r.xy;
      d.y *= 1.8;
      float dist = length(d);
      float rad = 2.0 + r.z * 14.0;
      float life = clamp(1.0 - r.z / 1.6, 0.0, 1.0);
      float ring = step(abs(dist - rad), 0.6) + 0.5 * step(4.0, rad - 3.0) * step(abs(dist - (rad - 4.0)), 0.6);
      col = mix(col, vec3(0.72, 0.86, 0.94), min(1.0, ring) * life * 0.75 * r.w);
    }

    // Shore: the bank shades the water under it (stepped), with a thin broken lap line at the
    // waterline and a faint second one that breathes in and out.
    col *= shore < 2.0 ? 0.62 : shore < 4.0 ? 0.78 : shore < 6.0 ? 0.9 : 1.0;
    float lap = noise(vec2(w.x * 0.3 + uTime * 0.6, w.y * 0.3 - uTime * 0.4));
    if (shore < 1.0 && lap > 0.45) col = mix(col, vec3(0.75, 0.88, 0.92), 0.45);
    float surf = 4.0 + floor(1.5 + 1.5 * sin(uTime * 1.3 + (w.x + w.y) * 0.04));
    if (abs(shore - surf) < 0.5 && lap > 0.35) col = mix(col, vec3(0.75, 0.88, 0.92), 0.14);
    glint = 0.22; // water mirrors light sources: warm glow pools on the surface
    // Sun glints only on wave crests.
    sparkle = step(0.985, hash(floor(w / 2.0) + floor(uTime * 2.0))) * step(0.66, crest);
  }

  // Wet ground darkens; low spots collect puddles that mirror light (and ripple in the rain).
  if (uWet > 0.0 && ground && !onSprite && wf.r == 0.0) {
    col *= 1.0 - 0.14 * uWet;
    float pm = noise(w / 26.0 + 3.7) * 0.7 + noise(w / 7.0) * 0.3;
    float edge = 1.0 - 0.22 * uWet;
    if (pm > edge) {
      // Shallow puddle: mirrors the sky a little (brighter toward its middle), glints under lights.
      float deep = smoothstep(edge, edge + 0.08, pm);
      col = mix(col * 0.8, vec3(0.42, 0.5, 0.62), 0.25 + 0.25 * deep);
      glint = 0.25;
      sparkle = uRain * 0.5 * step(0.993, hash(floor(w / 2.0) + floor(uTime * 7.0)));
    }
  }
  if (wf.r > 0.0 && !bankFace) sparkle += uRain * 0.3 * step(0.994, hash(floor(w / 2.0) + floor(uTime * 7.0) + 5.0));

  // Sun (walls throw directional shadows) and drifting cloud shadows dim only the ambient light.
  float shade = ground ? sunShadow(w) * 0.42 : 0.0;
  float cloud = smoothstep(0.42, 0.72, fbm((w + uWind) / 120.0)) * uClouds * 0.32;
  vec3 ambient = uAmbient * (1.0 - shade) * (1.0 - cloud);

  vec3 amb = col * ambient;
  amb = mix(vec3(dot(amb, vec3(0.299, 0.587, 0.114))), amb, uSaturation);
  vec3 total = ambient + light;
  col = amb + col * light + light * light * glint * 1.4 + haze + sparkle * max(max(total.r, total.g), total.b) * 0.7;
  if (uFog > 0.0) {
    // Rolling fog banks, lit by the ambient and (a little more) by nearby lights.
    float f = fbm((w + uWind * 0.6) / 70.0 + vec2(uTime * 0.03, 0.0));
    float amt = uFog * (0.35 + 0.65 * smoothstep(0.25, 0.8, f));
    col = mix(col, uFogColor * (ambient * 0.9 + 0.08 + light * 0.6), amt * 0.75);
  }
  finalColor = vec4(col * albedo.a, albedo.a);
}
