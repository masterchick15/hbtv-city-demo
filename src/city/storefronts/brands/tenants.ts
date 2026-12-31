import type { StorefrontConfig } from '../types'
import { paletteFor } from '../engine'

/*
 * STORE BANNER / NAME SIGN — two modes per store:
 *   Default: no signImage. The sign is drawn by code.
 *   Custom:  save a picture in public/signs/ and add  signImage: sign('file.png')  to the store below.
 * Best ratio: about 6:1 (e.g. 1800 x 300). Crop away any empty margin.
 */
const sign = (filename: string) => `./signs/${filename}`
const make = (data: Omit<StorefrontConfig, 'palette'>): StorefrontConfig => ({ ...data, palette: paletteFor(data.archetype) })

const logo = (slug: string, color = 'ffffff') => `https://cdn.simpleicons.org/${slug}/${color}`
const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=82`
const loadLocalPhoto = (filename: string) => `./interiors/${filename}`


// The photos are editorial interior/product references hosted by Unsplash.
// For production ownership/licensing control, replace these URLs with local
// optimized WebP files under public/interiors without changing the configs.
const panels = {
  cozy: [photo('photo-1442512595331-e89e73853f31'), photo('photo-1495474472287-4d71bcdd2085')],
  premiumCafe: [photo('photo-1517248135467-4c7edcad34c4'), photo('photo-1559339352-11d035aa65de')],
  casual: [photo('photo-1441986300917-64674bd600d8'), photo('photo-1555529669-e69e7aa0ba9a')],
  convenience: [photo('photo-1604719312566-8912e9c8a213'), photo('photo-1580913428735-bd3c269d6a82')],
  sports: [photo('photo-1542291026-7eec264c27ff'), photo('photo-1556906781-9a412961c28c')],
  technology: [photo('photo-1519389950473-47ba0277781c'), photo('photo-1498049794561-7780e7231661')],
  luxury: [photo('photo-1600210492486-724fe5c67fb0'), photo('photo-1600607687939-ce8a6c25118c')],
  burger: [photo('photo-1568901346375-23c9450c58cd')],
  chicken: [photo('photo-1626082927389-6cd097cdc6ec')],
  toy: [photo('photo-1558060370-d644479cb6f7'), photo('photo-1560961911-ba7ef651a56c')],
}

// Custom panels add local image within folder custom_panels for specific storefronts. The storefront config will override the default panels if custom panels are provided. 
const customPanels = {
  circleK: loadLocalPhoto('circle-k.webp'),
  sevenEleven: loadLocalPhoto('7-eleven.webp'),
  samsung: loadLocalPhoto('samsung.webp'),
}

export const boulevardStores: StorefrontConfig[] = [
  make({ id: 'starbucks', brand: 'Starbucks', logoText: 'STARBUCKS', logoUrl: logo('starbucks', 'ffffff'), archetype: 'cozy-cafe', x: -56, z: 77, width: 16, depth: 24, height: 8.8, yaw: Math.PI / 2,  signImage: sign('starbucks.webp'), imagePanels: [panels.cozy[0]] }),
  make({ id: 'pizza-4ps', brand: 'Pizza 4P’s', logoText: 'PIZZA 4P’S', logoUrl: 'https://cdn.jsdelivr.net/npm/vnlogos@0.10.0/logos/brands/pizza-4ps.png', archetype: 'premium-cafe', x: -56, z: 93.1, width: 16, depth: 24, height: 9.4, yaw: Math.PI / 2, imagePanels: [panels.premiumCafe[0]] }),
  make({ id: 'mcdonalds', brand: 'McDonald’s', logoText: 'M', logoUrl: logo('mcdonalds', 'ffc72c'), archetype: 'fast-food', x: -56, z: 109.2, width: 16, depth: 24, height: 10.2, yaw: Math.PI / 2, imagePanels: [panels.burger[0]] }),
  make({ id: '7-eleven', brand: '7-Eleven', logoText: '7-ELEVEN', logoUrl: logo('7eleven', 'ffffff'), archetype: 'convenience', x: -56, z: 125.3, width: 16, depth: 24, height: 8.8, yaw: Math.PI / 2, imagePanels: [customPanels.sevenEleven], signImage: sign('7-eleven.webp') }),
  make({ id: 'miniso', brand: 'MINISO', logoText: 'MINISO', logoUrl: logo('miniso', 'e60012'), archetype: 'casual-retail', x: -56, z: 141.4, width: 16, depth: 24, height: 9.4, yaw: Math.PI / 2, imagePanels: [panels.casual[1]] }),
  make({ id: 'nike', brand: 'Nike', logoText: 'NIKE', logoUrl: logo('nike', 'ffffff'), archetype: 'sports-brand', x: -56, z: 157.5, width: 16, depth: 24, height: 10.2, yaw: Math.PI / 2, imagePanels: [panels.sports[1]] }),
  make({ id: 'highlands', brand: 'Highlands Coffee', logoText: 'HIGHLANDS', logoUrl: 'https://cdn.jsdelivr.net/npm/vnlogos@0.10.0/logos/brands/highlands.png', archetype: 'premium-cafe', x: 56, z: 77, width: 16, depth: 24, height: 8.8, yaw: -Math.PI / 2, imagePanels: [panels.premiumCafe[1]] }),
  make({ id: 'kfc', brand: 'KFC', logoText: 'KFC', logoUrl: logo('kfc', 'ffffff'), archetype: 'fast-food', x: 56, z: 93.1, width: 16, depth: 24, height: 9.4, yaw: -Math.PI / 2, imagePanels: [panels.chicken[0]] }),
  make({ id: 'circle-k', brand: 'Circle K', logoText: 'CIRCLE K', logoUrl: logo('circlek', 'ffffff'), archetype: 'convenience', x: 56, z: 109.2, width: 16, depth: 24, height: 10.2, yaw: -Math.PI / 2, signImage: sign('circle-k.webp'), imagePanels: [customPanels.circleK] }),
  make({ id: 'lego', brand: 'LEGO Store', logoText: 'LEGO', logoUrl: logo('lego', 'ffffff'), archetype: 'casual-retail', x: 56, z: 125.3, width: 16, depth: 24, height: 8.8, yaw: -Math.PI / 2 }),
  make({ id: 'apple', brand: 'Apple Store', logoText: 'APPLE', logoUrl: logo('apple', 'ffffff'), archetype: 'luxury-retail', x: 56, z: 141.4, width: 16, depth: 24, height: 9.4, yaw: -Math.PI / 2 }),
  make({ id: 'samsung', brand: 'Samsung', logoText: 'SAMSUNG', logoUrl: logo('samsung', 'ffffff'), archetype: 'technology', x: 56, z: 157.5, width: 16, depth: 24, height: 10.2, yaw: -Math.PI / 2}),
]
