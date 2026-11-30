precision highp float;
// Final pass: vignette + chromatic aberration (hurt feedback).
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform float uVignette;
uniform float uAberration; // horizontal channel split in pixels

void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  vec2 off = vec2(uAberration * uInputSize.z, 0.0);
  c.r = texture(uTexture, vTextureCoord + off).r;
  c.b = texture(uTexture, vTextureCoord - off).b;
  vec2 uv = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
  c.rgb *= 1.0 - uVignette * smoothstep(0.35, 0.85, distance(uv, vec2(0.5)));
  finalColor = c;
}
