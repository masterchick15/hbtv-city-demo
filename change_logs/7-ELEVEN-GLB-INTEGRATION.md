# 7-Eleven GLB storefront integration

- The Central District tenant keeps its existing storefront config and placement:
  x=-56, z=125.3, width=16, depth=24, height=8.8, yaw=PI/2.
- `createStorefront()` now loads `/models/buildings/7-eleven.glb` for tenant id
  `7-eleven` and skips the procedural storefront generator for that tenant.
- The GLB is uniformly scaled to fit the existing storefront lot dimensions,
  centered on the lot, grounded at y=0, and placed using the existing tenant yaw.
- All other storefronts continue using the existing procedural storefront system.

Install:
1. Merge the source ZIP into your project, replacing `src/` files.
2. Merge the public-assets ZIP into your project's `public/` folder.
3. Ensure the final asset path is `public/models/buildings/7-eleven.glb`.

Validation: archive contents and source patch were checked. A browser/Vite runtime
test was not run in this environment.
