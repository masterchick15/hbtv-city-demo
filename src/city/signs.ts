/*
 * CUSTOM IMAGES FOR SIGNS AND STOREFRONT WINDOWS (all districts)
 * No entry = the default drawn sign / window. Put files in public/signs/ or public/windows/.
 *
 * Key by name to change every place with that name:   'Sky Bar': { sign: 'signs/sky-bar.png' }
 * Key by name@x,z to change one place only:           'HBTV@0,51': { sign: 'signs/mall.png' }
 * Central stores use their id:                        'highlands': { sign: 'signs/highlands.png' }
 * To list every key, open the site with ?signs at the end of the address and check the console (F12).
 */
import type { City } from './geometry'
import { cover, load, panel } from './storefronts/signage'

type Custom = { sign?: string; window?: string }
export const CUSTOM: Record<string, Custom> = {
  // 'Sky Bar': { sign: 'signs/sky-bar.png', window: 'windows/sky-bar.jpg' },
}

const listing = typeof location !== 'undefined' && location.search.includes('signs')

export function customFor(name: string, x: number, z: number): Custom {
  const key = `${name}@${Math.round(x)},${Math.round(z)}`
  if (listing) console.log(key)
  return { ...CUSTOM[name], ...CUSTOM[key] }
}

/** Lays a picture over the default surface. If it cannot load, the default simply stays visible. */
export function overlay(c: City, url: string, x: number, y: number, z: number, w: number, h: number, yaw: number, fit: 'contain' | 'cover') {
  load(url, img => panel(c, w, h, x, y, z, yaw, (g, W, H, redraw) => {
    g.fillStyle = '#10141c'; g.fillRect(0, 0, W, H)
    if (fit === 'cover') cover(g, img, W, H)
    else {
      const k = Math.min(W / img.naturalWidth, H / img.naturalHeight)
      g.drawImage(img, (W - img.naturalWidth * k) / 2, (H - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k)
    }
    redraw()
  }))
}
