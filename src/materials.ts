import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from 'three'

const files = {
  granite: [
    new URL('./assets/surfaces/granite_wall-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/granite_wall-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/granite_wall-arm.webp', import.meta.url).href,
  ],
  stone: [
    new URL('./assets/surfaces/stone_brick_wall_001-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/stone_brick_wall_001-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/stone_brick_wall_001-arm.webp', import.meta.url).href,
  ],
  iron: [
    new URL('./assets/surfaces/metal_plate_02-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/metal_plate_02-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/metal_plate_02-arm.webp', import.meta.url).href,
  ],
  timber: [
    new URL('./assets/surfaces/dark_wooden_planks-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/dark_wooden_planks-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/dark_wooden_planks-arm.webp', import.meta.url).href,
  ],
  powder: [
    new URL('./assets/surfaces/snow_02-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/snow_02-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/snow_02-arm.webp', import.meta.url).href,
  ],
  tracks: [
    new URL('./assets/surfaces/tracks-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/tracks-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/tracks-arm.webp', import.meta.url).href,
  ],
  fleece: [
    new URL('./assets/surfaces/knitted_fleece-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/knitted_fleece-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/knitted_fleece-arm.webp', import.meta.url).href,
  ],
  wool: [
    new URL('./assets/surfaces/wool_boucle-diff.webp', import.meta.url).href,
    new URL('./assets/surfaces/wool_boucle-nor_gl.webp', import.meta.url).href,
    new URL('./assets/surfaces/wool_boucle-arm.webp', import.meta.url).href,
  ],
}

type Name = keyof typeof files
export type Surface = Readonly<{ color: Texture; normal: Texture; arm: Texture }>
let active = new Map<Name, Surface>()

// Materials borrow these maps. Set scale and orientation in the geometry's UVs.
export function surface(name: Name): Surface | undefined {
  return active.get(name)
}

export function loadSurfaces(low: boolean, loader = typeof document === 'undefined' ? undefined : new TextureLoader()) {
  const bank = new Map<Name, Surface>()
  active = bank
  let closed = false
  const pending = new Set<Texture>()
  let finish: () => void
  const ready = new Promise<void>(resolve => { finish = resolve })
  // A slow or missing map must never strand the player on the loading screen.
  const timeout = setTimeout(seal, 5500)
  function seal() {
    if (closed) return
    closed = true
    clearTimeout(timeout)
    for (const map of pending) map.dispose()
    pending.clear()
    finish()
  }
  async function load(name: Name) {
    if (!loader || low) return
    const maps = await Promise.all(files[name].map(async url => {
      try {
        const texture = await loader.loadAsync(url)
        if (closed) {
          texture.dispose()
          return undefined
        }
        pending.add(texture)
        texture.wrapS = texture.wrapT = RepeatWrapping
        texture.anisotropy = 4
        return texture
      } catch {
        return undefined
      }
    }))
    if (closed) return
    for (const map of maps) if (map) pending.delete(map)
    const [color, normal, arm] = maps
    if (!color || !normal || !arm) {
      for (const map of maps) map?.dispose()
      return
    }
    color.colorSpace = SRGBColorSpace
    bank.set(name, { color, normal, arm })
  }
  Promise.all((Object.keys(files) as Name[]).map(load)).then(seal)
  return {
    ready,
    dispose() {
      seal()
      for (const maps of bank.values()) for (const texture of Object.values(maps)) texture.dispose()
      bank.clear()
    },
  }
}
