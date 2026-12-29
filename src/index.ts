import {
  generateViewerEnvironmentContentCells,
  resolveViewerEnvironmentCellSize,
  type ViewerEnvironmentAreaBounds,
  type ViewerEnvironmentAreaSpec
} from '@carstennichte/artworks-3d-viewer-runtime/scene-effects'

const protocolVersion = 1
const pluginId = 'artworks-studio-plugin-effect-trees'
const providers = [
  {
    id: 'community-scene-trees',
    displayName: 'Community Procedural Trees',
    pluginId,
    priority: 100,
    replacesKinds: ['trees'],
    defaults: { density: 0.55, size: 4, variation: 0.35, windSensitivity: 0.35 },
    schema: [
      { key: 'density', label: 'Dichte', type: 'number', min: 0.05, max: 1, step: 0.05 },
      { key: 'size', label: 'Baumhöhe', type: 'number', min: 1, max: 12, step: 0.25 },
      { key: 'variation', label: 'Größenvariation', type: 'number', min: 0, max: 1, step: 0.05 },
      { key: 'windSensitivity', label: 'Windempfindlichkeit', type: 'number', min: 0, max: 1, step: 0.05 }
    ]
  },
  {
    id: 'community-scene-bushes',
    displayName: 'Community Procedural Bushes',
    pluginId,
    priority: 100,
    replacesKinds: ['bushes'],
    defaults: { density: 0.65, size: 1.8, variation: 0.4, windSensitivity: 0.45 },
    schema: [
      { key: 'density', label: 'Dichte', type: 'number', min: 0.05, max: 1, step: 0.05 },
      { key: 'size', label: 'Buschgröße', type: 'number', min: 0.5, max: 5, step: 0.1 },
      { key: 'variation', label: 'Größenvariation', type: 'number', min: 0, max: 1, step: 0.05 },
      { key: 'windSensitivity', label: 'Windempfindlichkeit', type: 'number', min: 0, max: 1, step: 0.05 }
    ]
  }
]

interface Bounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  width: number
  depth: number
  centerX: number
  centerZ: number
  boundary: ViewerEnvironmentAreaBounds['boundary']
}

interface Context {
  bounds: Bounds
  qualityLevel: 'low' | 'medium' | 'high'
  environmentSegment?: {
    segmentId: string
    segment: Bounds & { frame: { matrix: number[]; up: [number, number, number] } }
  }
}

interface Instance {
  instanceId: string
  seed?: number
  area?: ViewerEnvironmentAreaSpec
}

interface SandboxInput {
  protocolVersion: number
  operation: string
  pluginId: string
  providerId?: string
  context?: Context
  config?: Record<string, string | number | boolean>
  instance?: Instance
}

function getSegment(context: Context): Bounds & { frame: { matrix: number[]; up: [number, number, number] } } {
  return context.environmentSegment?.segment ?? {
    ...context.bounds,
    frame: { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], up: [0, 1, 0] },
    boundary: { kind: 'rectangle' }
  }
}

function positionToWorld(frame: { matrix: number[] }, x: number, y: number, z: number): [number, number, number] {
  const matrix = frame.matrix
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]
  ]
}

function createVegetation(
  context: Context,
  config: Record<string, string | number | boolean>,
  instance: Instance,
  kind: 'trees' | 'bushes'
) {
  const segment = getSegment(context)
  const seed = instance.seed ?? 1
  const density = typeof config.density === 'number' ? config.density : 0.6
  const baseSize = typeof config.size === 'number' ? config.size : (kind === 'trees' ? 4 : 1.8)
  const variation = typeof config.variation === 'number' ? config.variation : 0.35
  const windSensitivity = typeof config.windSensitivity === 'number' ? config.windSensitivity : 0.35
  const area = instance.area ?? { mode: 'all', weight: 1, includes: [], excludes: [] }
  const qualityRatio = context.qualityLevel === 'high' ? 1 : context.qualityLevel === 'medium' ? 0.65 : 0.35
  const cellSize = kind === 'trees' ? 6 : 3
  const cells = generateViewerEnvironmentContentCells(
    segment,
    area,
    { seed, instanceId: instance.instanceId, segmentId: context.environmentSegment?.segmentId ?? 'flat-segment' },
    resolveViewerEnvironmentCellSize(segment, cellSize, 1800),
    qualityRatio
  )
  const items = cells.flatMap((cell, index) => {
    const sample = ((seed ^ Math.imul(index + 1, 0x45d9f3b)) >>> 0) / 0xffffffff
    if (sample > density) return []
    const sizeVariation = 1 - variation + variation * 2 * (((seed ^ Math.imul(index + 3, 0x27d4eb2d)) >>> 0) / 0xffffffff)
    const size = baseSize * sizeVariation
    return [{
      key: `${instance.instanceId}-${kind}-${index}`,
      position: positionToWorld(segment.frame, cell.x, 0, cell.z),
      height: kind === 'trees' ? size : size * 0.55,
      width: kind === 'trees' ? size * 0.24 : size * 0.8,
      crownScale: kind === 'trees' ? size * 0.42 : size * 0.7,
      windSensitivity,
      color: '#6f4e37',
      crownColor: kind === 'trees' ? '#4f7735' : '#668d3e'
    }]
  })
  return kind === 'trees' ? { kind, trees: items } : { kind, bushes: items }
}

export default {
  evaluate(input: SandboxInput) {
    if (input.protocolVersion !== protocolVersion) {
      throw new TypeError('Invalid vegetation sandbox request')
    }
    if (input.operation === 'describe-scene-effects') {
      if (input.pluginId !== pluginId) throw new TypeError('Invalid vegetation sandbox plugin id')
      return { protocolVersion, providers }
    }
    const provider = providers.find(candidate => candidate.id === input.providerId)
    if (input.operation !== 'scene-effects' || !provider || !input.context || !input.config || !input.instance) {
      throw new TypeError('Unsupported vegetation sandbox operation')
    }
    const kind = input.providerId === 'community-scene-trees' ? 'trees' : 'bushes'
    return { protocolVersion, effects: [createVegetation(input.context, input.config, input.instance, kind)] }
  }
}
