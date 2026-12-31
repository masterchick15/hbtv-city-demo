/**
 * New Year event crowd renderer.
 *
 * IMPORTANT: Event pedestrians use the same approximate body proportions as
 * Population in src/sim/population.ts. Only the animation/pose is event-specific.
 * Keep the character height close to 1.7–1.8 m; never scale performers into giants.
 *
 * All body parts are instanced so a large crowd remains inexpensive to draw.
 */
import * as T from 'three/webgpu'
import type { RealisticCrowd } from '../assets/RealisticCrowd'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Person = {
  x: number
  y: number
  z: number
  yaw: number
  phase: number
  scale: number
  dancer: boolean
}

// Clothing and skin variation stays intentionally restrained to match city NPCs.
const coats = [0x8d1f28, 0x1d3557, 0x222222, 0xe9e2d0, 0x2f5d50, 0xc98a2b, 0x6d4c7d, 0x4a6fa5]
const skins = [0xdc996c, 0xf2c399, 0x9b5f43, 0x7f4935, 0xc89269]
const hairs = [0x171214, 0x5a3822, 0x241a16, 0x0f0d0e, 0x8a5a30, 0x77737a]

export function createPeople(scene: T.Scene, people: Person[]) {
  // A vertical capsule helper. Geometry is centred at the origin unless noted.
  const capsule = (radius: number, length: number) =>
    new T.CapsuleGeometry(radius, length, 4, 8)

  const part = (geometry: T.BufferGeometry, palette: number[], seed: number) => {
    const material = new T.MeshStandardMaterial({ roughness: .82, metalness: 0 })
    const mesh = new T.InstancedMesh(geometry, material, people.length)
    people.forEach((_, i) => mesh.setColorAt(i, new T.Color(palette[(i * seed + seed) % palette.length])))
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }

  // Match Population.person(): slim legs, compact torso, oval head and modest arms.
  const legShape = mergeGeometries([
    capsule(.12, .56).translate(-.095, .45, 0),
    capsule(.12, .56).translate(.095, .45, 0),
  ])
  const torsoShape = new T.LatheGeometry(
    [[0, -.29], [.17, -.27], [.19, -.12], [.215, .08], [.23, .20], [.19, .27], [.08, .29], [0, .29]]
      .map(([x, y]) => new T.Vector2(x, y)),
    12,
  )
  const headShape = new T.SphereGeometry(1, 12, 10).scale(.205, .265, .22).translate(0, 1.66, .012)
  const hairShape = new T.SphereGeometry(1, 12, 8).scale(.228, .15, .245).translate(0, 1.745, -.018)
  const backHairShape = new T.SphereGeometry(1, 10, 8).scale(.222, .2, .15).translate(0, 1.68, -.055)

  // Geometry positions are relative to the character's ground-level root.
  const legs = part(legShape, [0x2a3242, 0x1c1d22, 0x46607f, 0x5b5148], 7)
  const torso = part(torsoShape, coats, 5)
  const head = part(headShape, skins, 3)
  const hair = part(hairShape, hairs, 11)
  const backHair = part(backHairShape, hairs, 13)

  // Arms are modelled around a shoulder pivot, matching the normal NPC arm length.
  const armGeometry = capsule(.085, .36).translate(0, -.265, 0)
  const left = part(armGeometry, coats, 5)
  const right = part(armGeometry.clone(), coats, 5)
  const all = [legs, torso, head, hair, backHair, left, right]
  const body = new T.Object3D()
  const joint = new T.Object3D()
  const matrix = new T.Matrix4()

  let tick = 0

  return {
    show(on: boolean) {
      all.forEach(mesh => { mesh.visible = on })
    },

    animate(time: number, excitement: number, camera: T.Vector3, realistic?: RealisticCrowd, dt = 1 / 60) {
      // Close-up event pedestrians must use the project's rigged GLB crowd assets.
      // Keep only distant pedestrians in the lightweight instanced procedural LOD.
      const near = people
        .map((person, index) => ({
          index,
          distanceSq: (person.x - camera.x) ** 2 + (person.y - camera.y) ** 2 + (person.z - camera.z) ** 2,
        }))
        .filter(item => item.distanceSq < 42 * 42)
        .sort((a, b) => a.distanceSq - b.distanceSq)
        .slice(0, 48)
      const glbIds = new Set<number>()
      realistic?.beginFrame()
      for (const item of near) {
        const person = people[item.index]
        // The GLB crowd is animated with authored Idle/Wave/Walk clips.
        // Hide the procedural proxy only after the GLB actor was successfully placed.
        if (realistic?.place(item.index, person.x, person.y, person.z, person.yaw, false, dt, excitement > .4)) {
          glbIds.add(item.index)
        }
      }
      tick++
      people.forEach((person, i) => {
        // GLB actors replace the procedural proxy in the near field.
        if (glbIds.has(i)) {
          for (const mesh of all) {
            const hidden = new T.Matrix4().makeScale(0, 0, 0)
            mesh.setMatrixAt(i, hidden)
          }
          return
        }
        // Update half the distant crowd each frame to limit CPU work at event scale.
        if (tick > 2 && (i + tick) % 2) return

        const beat = time * (person.dancer ? 7 : 5) + person.phase
        const energy = person.dancer ? 1 : excitement * (i % 4 ? 1 : .35)
        body.position.set(
          person.x,
          person.y + Math.max(0, Math.sin(beat)) * .055 * energy,
          person.z,
        )
        body.rotation.set(
          0,
          person.yaw + (person.dancer ? Math.sin(beat * .5) * .38 : Math.sin(time * .7 + person.phase) * .08),
          Math.sin(beat * .5) * .025,
        )
        body.scale.setScalar(person.scale)
        body.updateMatrix()

        for (const mesh of [legs, torso, head, hair, backHair]) {
          mesh.setMatrixAt(i, body.matrix)
        }

        const raised = energy > .5 && (person.dancer || i % 3 > 0)
        for (const [mesh, side] of [[left, -1], [right, 1]] as const) {
          joint.position.set(side * .235, 1.42, 0)
          // Raise arms for cheering, but keep the shoulder joint and arm length realistic.
          joint.rotation.set(
            0,
            0,
            side * (raised || (energy > .2 && side > 0 && i % 5 === 0)
              ? 2.25 + Math.sin(beat + side) * .28
              : .10 + Math.sin(beat) * .035),
          )
          joint.updateMatrix()
          mesh.setMatrixAt(i, matrix.multiplyMatrices(body.matrix, joint.matrix))
        }
      })

      all.forEach(mesh => {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      })
    },

    dispose() {
      all.forEach(mesh => {
        scene.remove(mesh)
        mesh.geometry.dispose()
        ;(mesh.material as T.Material).dispose()
      })
    },
  }
}
