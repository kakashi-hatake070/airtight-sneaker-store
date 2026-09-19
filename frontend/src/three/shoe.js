/**
 * Procedural sneaker geometry.
 *
 * The shoe is not a downloaded 3D model. Every part is generated at runtime by
 * extruding a 2D side-profile outline along the Z axis, which means:
 *   - there is no large .glb asset to ship or license,
 *   - each part is a separate named mesh, so the colourway customiser can
 *     recolour the upper, the swoosh and the sole independently.
 *
 * Local coordinate system before centring:
 *   X = heel (0) to toe (4.5)      Y = ground (0) upward      Z = shoe width
 */

import * as THREE from 'three'

export const PART_KEYS = ['upper', 'accent', 'sole']

/** Which named meshes each customiser control drives. */
export const PART_MESHES = {
  upper: ['upper', 'toecap', 'tongue', 'heelTab', 'eyeletPanel'],
  accent: ['swoosh', 'collar', 'laces', 'quarterPanel', 'wingPanel'],
  sole: ['midsole', 'outsole'],
}

const WIDTH = 1.5           // extrusion depth (the width of the shoe)
const BEVEL = 0.045         // rounds the hard extruded edges

function extrude(shape, { depth = WIDTH, bevel = BEVEL, steps = 1 } = {}) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 24,
  })
  // Extrusion runs 0..depth on Z; recentre so the shoe straddles Z = 0.
  geometry.translate(0, 0, -depth / 2)
  geometry.computeVertexNormals()
  return geometry
}

/* ---------------- 2D outlines ---------------- */

function outsoleShape() {
  const s = new THREE.Shape()
  s.moveTo(0.35, 0.00)
  s.lineTo(1.00, 0.00)
  s.lineTo(2.00, 0.00)
  s.lineTo(3.00, 0.00)
  s.lineTo(3.80, 0.00)
  s.quadraticCurveTo(4.20, 0.02, 4.38, 0.10)
  s.quadraticCurveTo(4.48, 0.18, 4.48, 0.28)
  s.quadraticCurveTo(4.42, 0.35, 4.30, 0.38)
  s.lineTo(3.50, 0.38)
  s.lineTo(2.00, 0.38)
  s.lineTo(1.00, 0.38)
  s.lineTo(0.35, 0.38)
  s.quadraticCurveTo(0.15, 0.36, 0.12, 0.25)
  s.quadraticCurveTo(0.10, 0.15, 0.15, 0.08)
  s.quadraticCurveTo(0.20, 0.02, 0.35, 0.00)
  return s
}

function midsoleShape() {
  const s = new THREE.Shape()
  s.moveTo(0.30, 0.35)
  s.lineTo(1.00, 0.35)
  s.lineTo(2.00, 0.35)
  s.lineTo(3.00, 0.35)
  s.lineTo(4.30, 0.35)
  s.quadraticCurveTo(4.45, 0.40, 4.40, 0.55)
  s.quadraticCurveTo(4.20, 0.58, 3.80, 0.58)
  s.lineTo(2.80, 0.56)
  s.lineTo(1.80, 0.57)
  s.lineTo(1.00, 0.58)
  s.lineTo(0.40, 0.62)
  s.quadraticCurveTo(0.15, 0.60, 0.12, 0.48)
  s.quadraticCurveTo(0.15, 0.38, 0.30, 0.35)
  return s
}

function upperShape(mid) {
  const collarTop = mid ? 2.2 : 1.6
  const s = new THREE.Shape()
  s.moveTo(0.38, 0.58)
  s.lineTo(1.50, 0.56)
  s.lineTo(2.50, 0.55)
  s.lineTo(3.50, 0.57)
  s.lineTo(4.30, 0.57)
  s.quadraticCurveTo(4.48, 0.70, 4.45, 0.88) // Bulbous toe
  s.quadraticCurveTo(4.35, 1.02, 4.15, 1.05)
  s.quadraticCurveTo(3.80, 1.05, 3.50, 1.10)
  s.lineTo(3.00, 1.18)
  s.lineTo(2.50, 1.25)
  s.lineTo(2.00, 1.35)
  s.lineTo(1.60, 1.50)
  s.lineTo(1.40, collarTop - 0.25)
  s.quadraticCurveTo(1.30, collarTop, 1.00, collarTop + 0.05)
  s.quadraticCurveTo(0.80, collarTop, 0.65, collarTop - 0.15)
  s.lineTo(0.55, 1.50)
  s.lineTo(0.40, 1.10)
  s.quadraticCurveTo(0.30, 0.80, 0.38, 0.58)
  return s
}

function toecapShape() {
  const s = new THREE.Shape()
  s.moveTo(3.10, 0.56)
  s.lineTo(3.60, 0.56)
  s.lineTo(4.10, 0.56)
  s.lineTo(4.32, 0.57)
  s.quadraticCurveTo(4.50, 0.72, 4.45, 0.90)
  s.quadraticCurveTo(4.38, 1.05, 4.18, 1.08)
  s.quadraticCurveTo(3.80, 1.08, 3.50, 1.12)
  s.lineTo(3.25, 1.15)
  s.quadraticCurveTo(3.10, 1.00, 3.05, 0.80)
  s.quadraticCurveTo(3.02, 0.65, 3.10, 0.56)
  return s
}

function quarterPanelShape() {
  const s = new THREE.Shape()
  s.moveTo(0.85, 0.60)
  s.lineTo(1.50, 0.58)
  s.lineTo(2.20, 0.58)
  s.lineTo(2.60, 0.58)
  s.lineTo(2.75, 0.85)
  s.lineTo(2.60, 1.10)
  s.lineTo(2.20, 1.25)
  s.lineTo(1.70, 1.45)
  s.lineTo(1.30, 1.25)
  s.lineTo(1.00, 1.10)
  s.lineTo(0.85, 0.85)
  s.lineTo(0.85, 0.60)
  return s
}

function eyeletPanelShape(mid) {
  const collarTop = mid ? 2.2 : 1.6
  const s = new THREE.Shape()
  s.moveTo(1.45, 1.35)
  s.lineTo(1.80, 1.20)
  s.lineTo(2.20, 1.12)
  s.lineTo(2.55, 1.12)
  s.lineTo(2.70, 1.18)
  s.lineTo(2.50, 1.30)
  s.lineTo(2.10, 1.45)
  s.lineTo(1.75, 1.60)
  s.lineTo(1.50, collarTop - 0.20)
  s.lineTo(1.20, collarTop - 0.25)
  s.lineTo(1.35, 1.55)
  s.lineTo(1.45, 1.35)
  return s
}

function wingPanelShape(mid) {
  const collarTop = mid ? 2.2 : 1.6
  const s = new THREE.Shape()
  s.moveTo(0.48, 1.25)
  s.lineTo(0.80, 1.25)
  s.lineTo(1.20, 1.25)
  s.lineTo(1.40, collarTop - 0.30)
  s.quadraticCurveTo(1.30, collarTop, 1.00, collarTop + 0.05)
  s.quadraticCurveTo(0.80, collarTop, 0.62, collarTop - 0.15)
  s.lineTo(0.55, 1.50)
  s.lineTo(0.48, 1.25)
  return s
}

function swooshShape() {
  const s = new THREE.Shape()
  s.moveTo(0.60, 1.45)
  s.lineTo(0.70, 1.25)
  s.quadraticCurveTo(0.85, 1.05, 1.20, 0.90)
  s.quadraticCurveTo(1.60, 0.75, 2.20, 0.72)
  s.quadraticCurveTo(2.80, 0.70, 3.40, 0.80)
  s.quadraticCurveTo(3.75, 0.88, 3.90, 1.05)
  s.quadraticCurveTo(3.75, 0.98, 3.50, 0.95)
  s.quadraticCurveTo(3.10, 0.90, 2.70, 0.92)
  s.quadraticCurveTo(2.00, 0.95, 1.40, 1.12)
  s.quadraticCurveTo(1.00, 1.28, 0.80, 1.45)
  s.lineTo(0.60, 1.45)
  return s
}

function tongueShape(mid) {
  const top = mid ? 2.30 : 1.70
  const s = new THREE.Shape()
  s.moveTo(1.70, 1.30)
  s.lineTo(2.00, 1.22)
  s.lineTo(2.40, 1.18)
  s.lineTo(2.70, 1.15)
  s.quadraticCurveTo(2.55, 1.50, 2.35, 1.80)
  s.quadraticCurveTo(2.15, top - 0.10, 2.00, top)
  s.quadraticCurveTo(1.75, top + 0.08, 1.55, top - 0.05)
  s.lineTo(1.50, 1.75)
  s.lineTo(1.60, 1.50)
  s.lineTo(1.70, 1.30)
  return s
}

/* ---------------- materials ---------------- */

function material(hex, { rough = 0.55, metal = 0.02 } = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness: rough,
    metalness: metal,
  })
}

/**
 * Build the shoe.
 * @param {{upper?:string, accent?:string, sole?:string}} colors
 * @param {{mid?:boolean}} options
 * @returns {THREE.Group} group whose children carry `name` values from PART_MESHES
 */
export function buildShoe(colors, options = {}) {
  const safe = colors || {}
  const upperHex = safe.upper || '#f4f4f5'
  const accentHex = safe.accent || '#111111'
  const soleHex = safe.sole || '#ffffff'
  const mid = Boolean(options && options.mid)

  const group = new THREE.Group()
  group.name = 'shoe'

  const add = (name, geometry, mat, position) => {
    const mesh = new THREE.Mesh(geometry, mat)
    mesh.name = name
    if (position) mesh.position.set(...position)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }

  // Sole unit -------------------------------------------------------------
  add('outsole', extrude(outsoleShape(), { depth: WIDTH + 0.08, bevel: 0.06 }),
      material('#1f1f22', { rough: 0.85, metal: 0.0 }))
  add('midsole', extrude(midsoleShape(), { depth: WIDTH + 0.04, bevel: 0.05 }),
      material(soleHex, { rough: 0.75, metal: 0.0 }))

  // Upper -----------------------------------------------------------------
  add('upper', extrude(upperShape(mid)), material(upperHex, { rough: 0.45, metal: 0.02 }))
  add('toecap', extrude(toecapShape(), { depth: WIDTH + 0.03 }),
      material(upperHex, { rough: 0.45, metal: 0.02 }))
  add('tongue', extrude(tongueShape(mid), { depth: WIDTH * 0.58, bevel: 0.03 }),
      material(upperHex, { rough: 0.60, metal: 0.0 }))
  add('heelTab', new THREE.BoxGeometry(0.12, 0.35, WIDTH * 0.42),
      material(upperHex, { rough: 0.5, metal: 0.02 }),
      [0.35, mid ? 2.10 : 1.50, 0]).rotation.z = 0.25

  // Accent parts ----------------------------------------------------------
  add('quarterPanel', extrude(quarterPanelShape(), { depth: WIDTH + 0.015, bevel: 0.02 }),
      material(accentHex, { rough: 0.35, metal: 0.02 }))
  add('eyeletPanel', extrude(eyeletPanelShape(mid), { depth: WIDTH + 0.02, bevel: 0.02 }),
      material(upperHex, { rough: 0.45, metal: 0.02 }))
  add('wingPanel', extrude(wingPanelShape(mid), { depth: WIDTH + 0.03, bevel: 0.02 }),
      material(accentHex, { rough: 0.35, metal: 0.02 }))

  // The swoosh
  const swooshGeometry = extrude(swooshShape(), { depth: 0.06, bevel: 0.02 })
  const swooshMaterial = material(accentHex, { rough: 0.35, metal: 0.02 })
  add('swoosh', swooshGeometry, swooshMaterial, [0, 0, WIDTH / 2 + 0.03])
  add('swoosh', swooshGeometry.clone(), swooshMaterial, [0, 0, -WIDTH / 2 - 0.03])

  // Padded collar
  const collarGeometry = new THREE.TorusGeometry(0.48, 0.12, 16, 40)
  const collar = add('collar', collarGeometry, material(accentHex, { rough: 0.8, metal: 0.0 }),
                     [1.05, mid ? 2.05 : 1.45, 0])
  collar.rotation.set(Math.PI / 2, 0, -0.28)
  collar.scale.set(1.20, 1, 0.85)

  // Laces
  const laceMaterial = material(accentHex, { rough: 0.85, metal: 0.0 })
  for (let i = 0; i < 5; i += 1) {
    const lace = add('laces', new THREE.BoxGeometry(0.10, 0.06, WIDTH * 0.55),
                     laceMaterial, [2.00 + i * 0.30, 1.40 - i * 0.05, 0])
    lace.rotation.z = -0.20
  }

  // Toe perforations
  const perfGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8)
  const perfMat = material('#050505', { rough: 0.9 }) // dark hole appearance
  const perfGroup = new THREE.Group()
  perfGroup.name = 'toecap' // group with toecap to move/scale together if needed

  const perfs = [
    [3.7, 1.05, 0.0], [3.8, 1.05, -0.2], [3.8, 1.05, 0.2],
    [3.9, 1.03, -0.4], [3.9, 1.03, 0.0], [3.9, 1.03, 0.4],
    [4.0, 1.0, -0.2], [4.0, 1.0, 0.2], [4.0, 1.0, -0.6], [4.0, 1.0, 0.6],
    [4.1, 0.98, 0.0], [4.1, 0.98, -0.4], [4.1, 0.98, 0.4],
    [4.2, 0.95, -0.2], [4.2, 0.95, 0.2]
  ]
  perfs.forEach(([px, py, pz]) => {
    const hole = new THREE.Mesh(perfGeom, perfMat)
    hole.position.set(px, py, pz)
    hole.rotation.z = -0.3 // slightly angled to match toe slope
    perfGroup.add(hole)
  })
  group.add(perfGroup)

  // Centre the finished shoe on the origin
  const box = new THREE.Box3().setFromObject(group)
  const centre = box.getCenter(new THREE.Vector3())
  group.children.forEach((child) => {
    child.position.sub(centre)
  })
  group.userData.size = box.getSize(new THREE.Vector3())

  return group
}

export function applyColors(group, colors) {
  if (!group || !colors) return
  const safe = colors || {}
  const map = {
    upper: safe.upper,
    accent: safe.accent,
    sole: safe.sole,
  }
  group.traverse((child) => {
    if (!child.isMesh) return
    if (child.name === 'outsole') return
    for (const [part, meshNames] of Object.entries(PART_MESHES)) {
      if (meshNames.includes(child.name) && map[part]) {
        // Keep perf dots dark
        if (child.geometry && child.geometry.type === 'CylinderGeometry' && child.name === '') {
            continue;
        }
        child.material.color.set(map[part])
      }
    }
  })
}

export function partForMesh(meshName) {
  for (const [part, meshNames] of Object.entries(PART_MESHES)) {
    if (meshNames.includes(meshName)) return part
  }
  return null
}

export function disposeShoe(group) {
  if (!group) return
  const seen = new Set()
  group.traverse((child) => {
    if (!child.isMesh) return
    if (!seen.has(child.geometry)) {
      child.geometry.dispose()
      seen.add(child.geometry)
    }
    if (!seen.has(child.material)) {
      child.material.dispose()
      seen.add(child.material)
    }
  })
}
