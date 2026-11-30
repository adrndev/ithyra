import {
  BufferImageSource,
  defaultFilterVert,
  Filter,
  GlProgram,
  Texture,
  UniformGroup,
} from 'pixi.js'
import type { GameMap } from '@ithyra/shared'
import lightingFrag from './lighting.frag?raw'
import gradeFrag from './grade.frag?raw'

export const MAX_LIGHTS = 32 // must match lighting.frag

/** Per-tile data for shaders: R = blocks light, G = water. */
function tileTexture(map: GameMap): Texture {
  const data = new Uint8Array(map.width * map.height * 4)
  for (let i = 0; i < map.width * map.height; i++) {
    data[i * 4] = map.occluder[i]! * 255
    data[i * 4 + 1] = map.water[i]! * 255
    data[i * 4 + 3] = 255
  }
  const source = new BufferImageSource({
    resource: data,
    width: map.width,
    height: map.height,
    scaleMode: 'nearest',
  })
  return new Texture({ source })
}

/** Per world pixel water field from loadMap: R = shore distance, G = run to the north shore. */
function waterTexture(map: GameMap, water: Uint8Array): Texture {
  const T = map.tileSize
  const source = new BufferImageSource({
    resource: water,
    width: map.width * T,
    height: map.height * T,
    scaleMode: 'nearest',
  })
  return new Texture({ source })
}

export function createLightingFilter(map: GameMap, water: Uint8Array) {
  const uniforms = new UniformGroup({
    uCam: { value: new Float32Array(2), type: 'vec2<f32>' },
    uMapTiles: { value: new Float32Array([map.width, map.height]), type: 'vec2<f32>' },
    uTileSize: { value: map.tileSize, type: 'f32' },
    uAmbient: { value: new Float32Array(3), type: 'vec3<f32>' },
    uTime: { value: 0, type: 'f32' },
    uShadows: { value: 1, type: 'f32' },
    uReflections: { value: 1, type: 'f32' },
    uLightCount: { value: 0, type: 'f32' },
    uSaturation: { value: 1, type: 'f32' },
    uLights: { value: new Float32Array(MAX_LIGHTS * 8), type: 'vec4<f32>', size: MAX_LIGHTS * 2 },
  })
  const filter = new Filter({
    glProgram: GlProgram.from({
      vertex: defaultFilterVert,
      fragment: lightingFrag,
      name: 'lighting',
    }),
    resources: {
      lightingUniforms: uniforms,
      uTiles: tileTexture(map).source,
      uWater: waterTexture(map, water).source,
    },
  })
  return { filter, u: uniforms.uniforms }
}

export function createGradeFilter() {
  const uniforms = new UniformGroup({
    uVignette: { value: 0.35, type: 'f32' },
    uAberration: { value: 0, type: 'f32' },
  })
  const filter = new Filter({
    glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment: gradeFrag, name: 'grade' }),
    resources: { gradeUniforms: uniforms },
  })
  return { filter, u: uniforms.uniforms }
}
