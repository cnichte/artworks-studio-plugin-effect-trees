import {
  generateViewerEnvironmentContentCells,
  ViewerWorldSegmentFrame,
  type ViewerEnvironmentAreaSpec,
  type ViewerEnvironmentSegment
} from '@carstennichte/artworks-3d-viewer-runtime/scene-effects'
import { Vector3 } from 'three'

interface Bounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  width: number
  depth: number
  centerX: number
  centerZ: number
}

interface Context {
  bounds: Bounds
  qualityLevel: 'low' | 'medium' | 'high'
  environmentSegment?: { segmentId: string; segment: ViewerEnvironmentSegment }
}

interface Instance {
  instanceId: string
  seed?: number
  area?: ViewerEnvironmentAreaSpec
  config?: Record<string, string | number | boolean>
}

interface VegetationItem {
  key: string
  position: [number, number, number]
  height: number
  width: number
  crownScale: number
  windSensitivity: number
  color: string
  crownColor: string
}

interface Effect {
  kind: 'trees' | 'bushes'
  trees?: VegetationItem[]
  bushes?: VegetationItem[]
}

function createVegetation(context: Context, config: Record<string, string | number | boolean>, instance: Instance, kind: 'trees' | 'bushes'): Effect {
  const segment = context.environmentSegment?.segment ?? {
    ...context.bounds,
    frame: new ViewerWorldSegmentFrame(),
    boundary: { kind: 'rectangle' as const }
  }
  const seed = instance.seed ?? 1
  const density = typeof config.density === 'number' ? config.density : 0.6
  const baseSize = typeof config.size === 'number' ? config.size : (kind === 'trees' ? 4 : 1.8)
  const variation = typeof config.variation === 'number' ? config.variation : 0.35
  const windSensitivity = typeof config.windSensitivity === 'number' ? config.windSensitivity : 0.35
  const area = instance.area ?? { mode: 'all' as const, weight: 1, includes: [], excludes: [] }
  const qualityRatio = context.qualityLevel === 'high' ? 1 : context.qualityLevel === 'medium' ? 0.65 : 0.35
  const cellSize = kind === 'trees' ? 6 : 3
  const cells = generateViewerEnvironmentContentCells(segment, area, {
    seed,
    instanceId: instance.instanceId,
    segmentId: context.environmentSegment?.segmentId ?? 'flat-segment'
  }, cellSize, qualityRatio)

  const items = cells.flatMap((cell, index) => {
    const sample = ((seed ^ Math.imul(index + 1, 0x45d9f3b)) >>> 0) / 0xffffffff
    if (sample > density) return []
    const sizeVariation = 1 - variation + variation * 2 * (((seed ^ Math.imul(index + 3, 0x27d4eb2d)) >>> 0) / 0xffffffff)
    const size = baseSize * sizeVariation
    const worldPosition = segment.frame.positionToWorld(new Vector3(cell.x, 0, cell.z))
    return [{
      key: `${instance.instanceId}-${kind}-${index}`,
      position: [worldPosition.x, worldPosition.y, worldPosition.z],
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
  createSceneEffects(): Array<{
    id: string
    displayName: string
    pluginId: string
    priority: number
    replacesKinds: Array<'trees' | 'bushes'>
    defaults: Record<string, string | number | boolean>
    schema: Array<{ key: string; label: string; type: 'number'; min: number; max: number; step: number }>
    matches(context: Context): boolean
    createEffects(context: Context, config: Record<string, string | number | boolean>, instance: Instance): Effect[]
  }> {
    return [
      {
        id: 'community-scene-trees',
        displayName: 'Community Procedural Trees',
        pluginId: 'artworks-studio-plugin-effect-trees',
        priority: 100,
        replacesKinds: ['trees'],
        defaults: { density: 0.55, size: 4, variation: 0.35, windSensitivity: 0.35 },
        schema: [
          { key: 'density', label: 'Dichte', type: 'number', min: 0.05, max: 1, step: 0.05 },
          { key: 'size', label: 'Baumhöhe', type: 'number', min: 1, max: 12, step: 0.25 },
          { key: 'variation', label: 'Größenvariation', type: 'number', min: 0, max: 1, step: 0.05 },
          { key: 'windSensitivity', label: 'Windempfindlichkeit', type: 'number', min: 0, max: 1, step: 0.05 }
        ],
        matches: () => true,
        createEffects: (context, config, instance) => [createVegetation(context, config, instance, 'trees')]
      },
      {
        id: 'community-scene-bushes',
        displayName: 'Community Procedural Bushes',
        pluginId: 'artworks-studio-plugin-effect-trees',
        priority: 100,
        replacesKinds: ['bushes'],
        defaults: { density: 0.65, size: 1.8, variation: 0.4, windSensitivity: 0.45 },
        schema: [
          { key: 'density', label: 'Dichte', type: 'number', min: 0.05, max: 1, step: 0.05 },
          { key: 'size', label: 'Buschgröße', type: 'number', min: 0.5, max: 5, step: 0.1 },
          { key: 'variation', label: 'Größenvariation', type: 'number', min: 0, max: 1, step: 0.05 },
          { key: 'windSensitivity', label: 'Windempfindlichkeit', type: 'number', min: 0, max: 1, step: 0.05 }
        ],
        matches: () => true,
        createEffects: (context, config, instance) => [createVegetation(context, config, instance, 'bushes')]
      }
    ]
  }
}
