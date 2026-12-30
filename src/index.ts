const protocolVersion = 1
const pluginId = 'artworks-studio-plugin-effect-trees'
const providerId = 'community-scene-trees'
const providers = [{
  id: providerId,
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
  ],
  environmentCells: {
    cellSize: 6,
    maxCells: 1800,
    qualityRatios: { low: 0.35, medium: 0.65, high: 1 }
  }
}]

interface TreeSandboxInput {
  protocolVersion: number
  operation: string
  pluginId?: string
  providerId?: string
  context?: {
    environmentSegment?: { segment: { frame: { matrix: number[] } } }
  }
  config?: Record<string, string | number | boolean>
  instance?: { instanceId: string; seed?: number }
  hostData?: { environmentCells: Array<{ x: number; z: number }> }
}

function createTrees(input: TreeSandboxInput) {
  if (!input.context || !input.config || !input.instance || !input.hostData ||
    !Array.isArray(input.hostData.environmentCells)) {
    throw new TypeError('Tree generation requires host environment cells')
  }
  const { config, instance } = input
  const matrix = input.context.environmentSegment?.segment.frame.matrix ?? [
    1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1
  ]
  const seed = instance.seed ?? 1
  const density = typeof config.density === 'number' ? config.density : 0.6
  const baseSize = typeof config.size === 'number' ? config.size : 4
  const variation = typeof config.variation === 'number' ? config.variation : 0.35
  const windSensitivity = typeof config.windSensitivity === 'number' ? config.windSensitivity : 0.35
  const trees = input.hostData.environmentCells.flatMap((cell, index) => {
    const sample = ((seed ^ Math.imul(index + 1, 0x45d9f3b)) >>> 0) / 0xffffffff
    if (sample > density) return []
    const sizeVariation = 1 - variation + variation * 2 * (((seed ^ Math.imul(index + 3, 0x27d4eb2d)) >>> 0) / 0xffffffff)
    const size = baseSize * sizeVariation
    return [{
      key: `${instance.instanceId}-trees-${index}`,
      position: [
        matrix[0] * cell.x + matrix[8] * cell.z + matrix[12],
        matrix[1] * cell.x + matrix[9] * cell.z + matrix[13],
        matrix[2] * cell.x + matrix[10] * cell.z + matrix[14]
      ],
      height: size,
      width: size * 0.24,
      crownScale: size * 0.42,
      windSensitivity,
      color: '#6f4e37',
      crownColor: '#4f7735'
    }]
  })
  return { kind: 'trees', trees }
}

export default {
  evaluate(input: TreeSandboxInput) {
    if (input.protocolVersion !== protocolVersion) throw new TypeError('Invalid tree sandbox request')
    if (input.operation === 'describe-scene-effects') {
      if (input.pluginId !== pluginId) throw new TypeError('Invalid tree sandbox plugin id')
      return { protocolVersion, providers }
    }
    if (input.operation !== 'scene-effects' || input.providerId !== providerId) {
      throw new TypeError('Unsupported tree sandbox operation')
    }
    return { protocolVersion, effects: [createTrees(input)] }
  }
}
