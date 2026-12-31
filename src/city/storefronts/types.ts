export type StoreArchetype =
  | 'technology'
  | 'cozy-cafe'
  | 'premium-cafe'
  | 'convenience'
  | 'casual-retail'
  | 'fast-food'
  | 'luxury-retail'
  | 'sports-retail'
  | 'sports-brand'

export type StorePalette = {
  facade: number
  secondary: number
  glass: number
  trim: number
  accent: number
  interior: number
  floor: number
  warmLight: number
}

export type StorefrontConfig = {
  id: string
  brand: string
  archetype: StoreArchetype
  x: number
  z: number
  width: number
  depth: number
  height: number
  yaw: number
  palette: StorePalette
  /** Official/local SVG or PNG URL. Prefer /logos/<brand>.svg for self-hosted assets. */
  logoUrl?: string
  logoText?: string
  showBrandName?: boolean
  /** Real interior / campaign images mounted on interior display walls. */
  /** Custom banner picture in public/signs/. Leave out for the default drawn sign. */
  signImage?: string
  imagePanels?: string[]
}
