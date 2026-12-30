const protocolVersion = 1
const pluginId = 'artworks-studio-plugin-effect-trees'
const providerId = 'community-scene-trees'
const providers = [{
  id: providerId,
  displayName: 'Community Procedural Trees',
  pluginId,
  priority: 100,
  replacesKinds: ['trees'],
  defaults: {
    placement: 'forest', broadleaf: true, columnar: true, conifer: true, fluffy: true,
    density: 0.55, size: 4, variation: 0.35, windSensitivity: 0.35
  },
  schema: [
    { key: 'placement', label: 'Anzahl', type: 'select', options: [
      { value: 'single', label: 'Ein einzelner Baum' },
      { value: 'forest', label: 'Wald' }
    ] },
    { key: 'broadleaf', label: 'Breite Laubbäume', type: 'boolean', atLeastOneGroup: 'tree-shapes' },
    { key: 'columnar', label: 'Schlanke Laubbäume', type: 'boolean', atLeastOneGroup: 'tree-shapes' },
    { key: 'conifer', label: 'Nadelbäume', type: 'boolean', atLeastOneGroup: 'tree-shapes' },
    { key: 'fluffy', label: 'Luftige Laubbäume', type: 'boolean', atLeastOneGroup: 'tree-shapes' },
    { key: 'density', label: 'Dichte', type: 'number', min: 0.05, max: 1, step: 0.05 },
    { key: 'size', label: 'Baumhöhe', type: 'number', min: 1, max: 12, step: 0.25 },
    { key: 'variation', label: 'Größenvariation', type: 'number', min: 0, max: 1, step: 0.05 },
    { key: 'windSensitivity', label: 'Windempfindlichkeit', type: 'number', min: 0, max: 1, step: 0.05 }
  ],
  environmentCells: {
    cellSize: 6,
    maxCells: 1800,
    qualityRatios: { low: 1, medium: 1, high: 1 }
  }
}]

interface TreeSandboxInput {
  protocolVersion: number
  operation: string
  pluginId?: string
  providerId?: string
  context?: {
    environmentSegment?: { segment: { frame: { matrix: number[] } } }
    qualityLevel: 'low' | 'medium' | 'high'
  }
  config?: Record<string, string | number | boolean>
  instance?: { instanceId: string; seed?: number }
  hostData?: { environmentCells: Array<{ addressX: number; addressZ: number; x: number; z: number; coverage: number }> }
}

type TreeShape = 'broadleaf' | 'columnar' | 'conifer' | 'fluffy'

function sample(seed: number, x: number, z: number, salt: number): number {
  let value = Math.imul(x ^ seed, 0x45d9f3b) ^ Math.imul(z, 0x27d4eb2d) ^ salt
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b)
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b)
  return ((value ^ (value >>> 16)) >>> 0) / 0x100000000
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
  const { density, size: baseSize, variation, windSensitivity, placement } = config
  if (typeof density !== 'number' || typeof baseSize !== 'number' || typeof variation !== 'number'
    || typeof windSensitivity !== 'number' || (placement !== 'single' && placement !== 'forest')) {
    throw new TypeError('Tree parameters are invalid')
  }
  const shapes: TreeShape[] = (['broadleaf', 'columnar', 'conifer', 'fluffy'] as const)
    .filter(shape => config[shape] === true)
  if (shapes.length === 0) throw new RangeError('Mindestens ein Baumtyp muss ausgewählt sein.')
  const qualityRatios = { low: 0.35, medium: 0.65, high: 1 }
  const qualityRatio = qualityRatios[input.context.qualityLevel]
  if (qualityRatio === undefined) throw new TypeError('Tree quality level is invalid')
  const trees = input.hostData.environmentCells.flatMap(cell => {
    const { addressX: x, addressZ: z } = cell
    if (placement === 'forest' && sample(seed, x, z, 5) >= qualityRatio) return []
    if (placement === 'forest' && sample(seed, x, z, 1) >= density * cell.coverage) return []
    const sizeVariation = 1 + variation * 0.6 * (sample(seed, x, z, 2) * 2 - 1)
    const size = baseSize * sizeVariation
    const variant = Math.floor(sample(seed, x, z, 3) * 0x100000000)
    const shape = shapes[Math.floor(sample(seed, x, z, 4) * shapes.length)]
    return [{
      key: `${instance.instanceId}-tree-${x}-${z}`,
      position: [
        matrix[0] * cell.x + matrix[8] * cell.z + matrix[12],
        matrix[1] * cell.x + matrix[9] * cell.z + matrix[13],
        matrix[2] * cell.x + matrix[10] * cell.z + matrix[14]
      ],
      height: size,
      width: size * 0.1,
      crownScale: size * 0.5,
      windSensitivity,
      color: '#6f4e37',
      crownColor: shape === 'conifer' ? '#3d6940' : '#588444',
      shape,
      variant
    }]
  })
  if (placement === 'single') {
    trees.sort((a, b) => a.variant - b.variant || a.key.localeCompare(b.key))
  }
  return { kind: 'trees', placement, trees }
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
