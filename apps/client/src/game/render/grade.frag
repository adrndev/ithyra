precision highp float;
// Final color grade: saturation by time of day + vignette.
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform float uSaturation;
uniform float uVignette;

void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  c.rgb = mix(vec3(l), c.rgb, uSaturation);
  vec2 uv = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
  c.rgb *= 1.0 - uVignette * smoothstep(0.35, 0.85, distance(uv, vec2(0.5)));
  finalColor = c;
}
