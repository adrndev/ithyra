precision highp float;
// Final pass: time-of-day/weather grade tint, lightning flash, vignette, chromatic aberration.
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform float uVignette;
uniform float uAberration; // horizontal channel split in pixels
uniform vec3 uTint;        // per-phase grade (warm dusk, cool night, violet Veil Storm)
uniform float uFlash;      // lightning: 0..1 white-blue wash

void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  vec2 off = vec2(uAberration * uInputSize.z, 0.0);
  c.r = texture(uTexture, vTextureCoord + off).r;
  c.b = texture(uTexture, vTextureCoord - off).b;
  vec2 uv = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
  c.rgb *= uTint;
  c.rgb = mix(c.rgb, vec3(0.85, 0.9, 1.0) * (0.6 + c.rgb), uFlash * 0.7);
  c.rgb *= 1.0 - uVignette * smoothstep(0.35, 0.85, distance(uv, vec2(0.5)));
  finalColor = c;
}
