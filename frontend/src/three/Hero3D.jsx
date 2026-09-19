/**
 * Hero3D -- the landing page scene: a slowly rotating shoe that floats above a
 * soft shadow, with drifting spheres behind it. Mirrors reference 1, where the
 * product sits in front of oversized headline type.
 */

import { useShoeScene } from './useShoeScene'

export default function Hero3D({ colors, mid = false }) {
  const { mountRef } = useShoeScene({
    colors,
    mid,
    autoRotate: true,
    autoRotateSpeed: 0.22,
    interactive: true,
    spheres: true,
    float: true,
    tilt: -0.18,          // matches the tilted product shot in the reference
  })

  return <div className="hero-canvas" ref={mountRef} aria-hidden="true" />
}
