# New Year NPC consistency fix

## Files changed
- `src/events/crowd.ts`
- `src/events/newYear.ts`

## What changed
- Rebuilt the event crowd's instanced character proportions to match the normal procedural NPC proportions in `src/sim/population.ts`.
- Reduced the event crowd's height variation to a restrained 0.96–1.04 multiplier.
- Removed the oversized performer multipliers (1.25–1.5); performers now use the same base human scale.
- Moved event crowd roots from y=0.45 to y=0.092 so pedestrians stand on the ground rather than appearing to float.
- Kept the New Year-specific cheering, dancing, crowd placement, fireworks and instanced rendering.

## Validation note
The supplied ZIP does not include `package.json`, a lockfile, or installed dependencies, so a full Vite/TypeScript application build and browser runtime test could not be run from this archive. A TypeScript syntax check reported only unresolved imports caused by those absent dependencies.
