precision highp float;
// World lighting pass at low resolution: ambient + point lights with tile shadows, water.
// Input texture = unlit world (albedo). Tile data: R = occluder, G = water.
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform sampler2D uTiles;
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

const int MAX_LIGHTS = 32;
const float BANDS = 8.0;

vec4 tileAt(vec2 t) {
  if (t.x < 0.0 || t.y < 0.0 || t.x >= uMapTiles.x || t.y >= uMapTiles.y) return vec4(0.0);
  return texture(uTiles, (t + 0.5) / uMapTiles);
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Grid walk (Amanatides-Woo) between the light's tile and the pixel's tile; both end tiles are
// skipped so walls facing a light are lit and torches on walls still shine.
bool reaches(vec2 a, vec2 b) {
  vec2 p = a / uTileSize;
  vec2 q = b / uTileSize;
  vec2 cell = floor(p);
  vec2 end = floor(q);
  if (cell == end) return true;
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
    if (tileAt(cell).r > 0.5) return false;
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
    vec3 lc = mix(c.rgb * c.rgb, mix(c.rgb, vec3(1.0, 0.96, 0.88), 0.5), lin);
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
  vec3 haze;
  vec3 light = lightAt(w, tile, here.r > 0.5, haze);
  if (here.g > 0.5) {
    float T = uTileSize;
    vec2 inTile = w - tile * T;
    // Distance in px to the shore in each direction (tile-resolution scan).
    float up = 1e3, down = 1e3, left = 1e3, right = 1e3;
    for (int k = 1; k <= 6; k++) {
      float fk = float(k);
      if (up > 999.0 && tileAt(tile + vec2(0, -fk)).g < 0.5) up = inTile.y + (fk - 1.0) * T;
      if (down > 999.0 && tileAt(tile + vec2(0, fk)).g < 0.5) down = T - inTile.y + (fk - 1.0) * T;
      if (left > 999.0 && tileAt(tile + vec2(-fk, 0)).g < 0.5) left = inTile.x + (fk - 1.0) * T;
      if (right > 999.0 && tileAt(tile + vec2(fk, 0)).g < 0.5) right = T - inTile.x + (fk - 1.0) * T;
    }
    float shore = min(min(up, down), min(left, right));
    float depth = clamp(shore / (3.0 * T), 0.0, 1.0);
    col = mix(col, mix(vec3(0.22, 0.52, 0.58), vec3(0.04, 0.14, 0.3), depth), 0.8);

    // Mirror whatever stands on the north shore, with a pixel-snapped horizontal wobble.
    if (uReflections > 0.5 && up < 999.0) {
      float wave = floor((noise(vec2(w.y * 0.35, uTime * 1.3)) - 0.5) * 3.0 + 0.5);
      vec2 rs = vec2(w.x + wave, w.y - 2.0 * up) - uCam;
      vec2 ruv = (rs - uOutputFrame.xy) * uInputSize.zw;
      vec2 maxUv = uOutputFrame.zw * uInputSize.zw;
      if (all(greaterThanEqual(ruv, vec2(0.0))) && all(lessThan(ruv, maxUv))) {
        vec4 r = texture(uTexture, ruv);
        float fade = (1.0 - clamp(up / (4.0 * T), 0.0, 1.0)) * 0.55;
        col = mix(col, r.rgb * vec3(0.75, 0.9, 1.0), fade * r.a);
      }
    }

    float foam = 1.0 + floor(noise(vec2(w.x * 0.25 + uTime * 0.8, w.y * 0.25 - uTime * 0.5)) * 2.5);
    if (shore <= foam) col = mix(col, vec3(0.85, 0.95, 1.0), 0.6);
    glint = 0.22; // water mirrors light sources: warm glow pools on the surface
    sparkle = step(0.993, hash(floor(w / 2.0) + floor(uTime * 3.0))) * (1.0 - depth * 0.5);
  }

  vec3 amb = col * uAmbient;
  amb = mix(vec3(dot(amb, vec3(0.299, 0.587, 0.114))), amb, uSaturation);
  vec3 total = uAmbient + light;
  col = amb + col * light + light * light * glint * 1.4 + haze + sparkle * max(max(total.r, total.g), total.b) * 0.7;
  finalColor = vec4(col * albedo.a, albedo.a);
}
