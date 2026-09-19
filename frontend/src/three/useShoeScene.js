/**
 * useShoeScene -- mounts a Three.js scene containing one procedural sneaker.
 *
 * Both the landing hero and the product page viewer use this hook, which keeps
 * renderer setup, lighting, drag-to-rotate, resizing and cleanup in one place.
 */

import { useCallback, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { applyColors, buildShoe, disposeShoe, partForMesh } from './shoe'

/** Soft elliptical shadow blob, drawn to a canvas and used as a texture. */
function contactShadowTexture() {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (!ctx) return new THREE.Texture()
    const gradient = ctx.createRadialGradient(128, 128, 4, 128, 128, 126)
    gradient.addColorStop(0, 'rgba(13,13,15,0.42)')
    gradient.addColorStop(0.45, 'rgba(13,13,15,0.16)')
    gradient.addColorStop(1, 'rgba(13,13,15,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(canvas)
  } catch {
    return new THREE.Texture()
  }
}

export function useShoeScene({
  colors,
  mid = false,
  autoRotate = false,
  autoRotateSpeed = 0.25,
  interactive = true,
  spheres = false,
  float = false,
  tilt = 0,
  onPickPart = null,
} = {}) {
  const mountRef = useRef(null)
  const engine = useRef(null)
  const optionsRef = useRef({ autoRotate, autoRotateSpeed, onPickPart, interactive })

  useEffect(() => {
    optionsRef.current = { autoRotate, autoRotateSpeed, onPickPart, interactive }
  }, [autoRotate, autoRotateSpeed, onPickPart, interactive])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setClearAlpha(0)
      mount.appendChild(renderer.domElement)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      renderer.domElement.style.touchAction = 'pan-y'
      renderer.domElement.style.cursor = optionsRef.current.interactive ? 'grab' : 'default'
    } catch (err) {
      console.warn('WebGL Renderer could not be initialized:', err)
      return undefined
    }

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)

    // Lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd6d6e0, 1.05))
    const key = new THREE.DirectionalLight(0xffffff, 1.9)
    key.position.set(3.6, 6.2, 4.8)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xffffff, 0.55)
    rim.position.set(-4.2, 2.4, -3.6)
    scene.add(rim)

    const pivot = new THREE.Group()
    let shoe = buildShoe(colors, { mid })
    shoe.rotation.z = tilt
    pivot.add(shoe)
    pivot.rotation.y = -0.28
    pivot.rotation.x = 0.06
    scene.add(pivot)

    let size = shoe.userData.size || new THREE.Vector3(4.4, 2, 1.5)

    const shadowTexture = contactShadowTexture()
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(size.x * 1.5, size.x * 1.5),
      new THREE.MeshBasicMaterial({
        map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.9,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = -size.y / 2 - 0.14
    scene.add(shadow)

    let cancelled = false
    const modelLoader = new FBXLoader()
    modelLoader.load('/models/air-jordan-1/sketchfab_shoe.fbx', (model) => {
      if (cancelled) {
        disposeShoe(model)
        return
      }

      const sourceBox = new THREE.Box3().setFromObject(model)
      const sourceSize = sourceBox.getSize(new THREE.Vector3())
      const largestDimension = Math.max(sourceSize.x, sourceSize.y, sourceSize.z)
      if (!largestDimension) return

      model.scale.setScalar(4.4 / largestDimension)
      const modelBox = new THREE.Box3().setFromObject(model)
      const modelCenter = modelBox.getCenter(new THREE.Vector3())
      size = modelBox.getSize(new THREE.Vector3())
      model.position.sub(modelCenter)
      const textureLoader = new THREE.TextureLoader()
      const shoeBaseColor = textureLoader.load('/models/air-jordan-1/textures/shoe_BaseColor.png')
      const shoeNormal = textureLoader.load('/models/air-jordan-1/textures/shoe_Normal.png')
      const shoeRoughness = textureLoader.load('/models/air-jordan-1/textures/shoe_Roughness.png')
      const laceBaseColor = textureLoader.load('/models/air-jordan-1/textures/shoelace_BaseColor.png')
      const laceNormal = textureLoader.load('/models/air-jordan-1/textures/shoelace_Normal.png')
      const laceRoughness = textureLoader.load('/models/air-jordan-1/textures/shoelace_Roughness.png')
      shoeBaseColor.colorSpace = THREE.SRGBColorSpace
      laceBaseColor.colorSpace = THREE.SRGBColorSpace
      model.traverse((child) => {
        if (!child.isMesh) return
        const isLace = /lace/i.test(child.name)
        const material = Array.isArray(child.material) ? child.material : [child.material]
        material.forEach((entry) => {
          if (!entry) return
          entry.color.set('#ffffff')
          entry.map = isLace ? laceBaseColor : shoeBaseColor
          entry.normalMap = isLace ? laceNormal : shoeNormal
          entry.roughnessMap = isLace ? laceRoughness : shoeRoughness
          entry.roughness = 0.72
          entry.metalness = 0
          entry.needsUpdate = true
        })
        child.castShadow = true
        child.receiveShadow = true
      })

      pivot.remove(shoe)
      disposeShoe(shoe)
      shoe = model
      pivot.add(shoe)
      shadow.geometry.dispose()
      shadow.geometry = new THREE.PlaneGeometry(size.x * 1.5, size.x * 1.5)
      shadow.position.y = -size.y / 2 - 0.14
      if (engine.current) engine.current.shoe = shoe
      fitCamera()
    }, undefined, (error) => {
      console.warn('FBX sneaker model could not be loaded; using procedural shoe:', error)
    })

    const orbs = []
    if (spheres) {
      const orbGeometry = new THREE.SphereGeometry(1, 24, 20)
      for (let i = 0; i < 9; i += 1) {
        const orb = new THREE.Mesh(
          orbGeometry,
          new THREE.MeshStandardMaterial({
            color: 0xffffff, roughness: 0.18, metalness: 0.02,
            transparent: true, opacity: 0.5,
          }),
        )
        const radius = 0.16 + (i % 4) * 0.13
        orb.scale.setScalar(radius)
        orb.position.set(
          -3.4 + ((i * 1.37) % 6.8),
          -1.5 + ((i * 0.83) % 3.4),
          -1.4 - ((i * 0.51) % 2.2),
        )
        orb.userData.drift = 0.16 + (i % 5) * 0.06
        orb.userData.phase = i * 0.7
        scene.add(orb)
        orbs.push(orb)
      }
    }

    function fitCamera() {
      if (!mount || !renderer) return
      const width = mount.clientWidth || 300
      const height = mount.clientHeight || 300
      const aspect = width / height
      camera.aspect = aspect
      const fov = (camera.fov * Math.PI) / 180
      const fitHeight = size.y / 0.62
      const fitWidth = size.x / (0.82 * Math.min(aspect, 2.1))
      camera.position.set(0, size.y * 0.06, Math.max(fitHeight, fitWidth) / (2 * Math.tan(fov / 2)))
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    fitCamera()

    const observer = new ResizeObserver(fitCamera)
    observer.observe(mount)

    /* ---------------- interaction ---------------- */
    const drag = { active: false, moved: 0, lastX: 0, lastY: 0, velocity: 0 }
    const targetRotationX = { value: pivot.rotation.x }

    function onPointerDown(event) {
      if (!optionsRef.current.interactive) return
      drag.active = true
      drag.moved = 0
      drag.lastX = event.clientX
      drag.lastY = event.clientY
      if (renderer.domElement) {
        renderer.domElement.style.cursor = 'grabbing'
        renderer.domElement.setPointerCapture?.(event.pointerId)
      }
    }

    function onPointerMove(event) {
      if (!drag.active) return
      const dx = event.clientX - drag.lastX
      const dy = event.clientY - drag.lastY
      drag.lastX = event.clientX
      drag.lastY = event.clientY
      drag.moved += Math.abs(dx) + Math.abs(dy)
      pivot.rotation.y += dx * 0.0085
      drag.velocity = dx * 0.0085
      targetRotationX.value = THREE.MathUtils.clamp(
        targetRotationX.value + dy * 0.004, -0.45, 0.5,
      )
    }

    function onPointerUp(event) {
      if (!drag.active) return
      drag.active = false
      if (renderer.domElement) {
        renderer.domElement.style.cursor = optionsRef.current.interactive ? 'grab' : 'default'
        renderer.domElement.releasePointerCapture?.(event.pointerId)
      }
      if (drag.moved < 6 && optionsRef.current.onPickPart) {
        pickPart(event)
      }
    }

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()

    function pickPart(event) {
      if (!renderer.domElement) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(shoe.children, false)
      if (!hits.length) return
      const part = partForMesh(hits[0].object.name)
      if (part) optionsRef.current.onPickPart(part)
    }

    const canvas = renderer.domElement
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('pointerleave', onPointerUp)

    /* ---------------- animation loop ---------------- */
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const clock = new THREE.Clock()
    let frame = 0

    function tick() {
      frame = requestAnimationFrame(tick)
      try {
        const elapsed = clock.getElapsedTime()
        const delta = Math.min(clock.getDelta(), 0.05)

        if (optionsRef.current.autoRotate && !drag.active && !prefersReducedMotion) {
          pivot.rotation.y += optionsRef.current.autoRotateSpeed * delta
        } else if (!drag.active && Math.abs(drag.velocity) > 0.0001) {
          pivot.rotation.y += drag.velocity
          drag.velocity *= 0.94
        }

        pivot.rotation.x += (targetRotationX.value - pivot.rotation.x) * 0.12

        if (float && !prefersReducedMotion) {
          shoe.position.y = Math.sin(elapsed * 1.1) * 0.09
          shadow.material.opacity = 0.9 - Math.sin(elapsed * 1.1) * 0.16
        }

        orbs.forEach((orb) => {
          orb.position.y += Math.sin(elapsed * orb.userData.drift + orb.userData.phase) * 0.0016
          orb.position.x += Math.cos(elapsed * orb.userData.drift * 0.7) * 0.0009
        })

        renderer.render(scene, camera)
      } catch (e) {
        console.warn('Render tick error:', e)
      }
    }
    tick()

    engine.current = { scene, camera, renderer, pivot, shoe, targetRotationX, drag }

    /* ---------------- cleanup ---------------- */
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      try {
        canvas.removeEventListener('pointerdown', onPointerDown)
        canvas.removeEventListener('pointermove', onPointerMove)
        canvas.removeEventListener('pointerup', onPointerUp)
        canvas.removeEventListener('pointercancel', onPointerUp)
        canvas.removeEventListener('pointerleave', onPointerUp)
        disposeShoe(shoe)
        shadow.geometry.dispose()
        shadow.material.dispose()
        shadowTexture.dispose()
        orbs.forEach((orb) => {
          orb.geometry.dispose()
          orb.material.dispose()
        })
        renderer.dispose()
        if (canvas.parentNode === mount) mount.removeChild(canvas)
      } catch (err) {
        console.warn('Cleanup error:', err)
      }
      engine.current = null
    }
  }, [mid, spheres, float, tilt])

  useEffect(() => {
    if (engine.current?.shoe) applyColors(engine.current.shoe, colors)
  }, [colors?.upper, colors?.accent, colors?.sole])

  const spinBy = useCallback((degrees) => {
    if (engine.current) engine.current.pivot.rotation.y += (degrees * Math.PI) / 180
  }, [])

  const resetView = useCallback(() => {
    if (!engine.current) return
    engine.current.pivot.rotation.y = -0.28
    engine.current.targetRotationX.value = 0.06
    engine.current.drag.velocity = 0
  }, [])

  return { mountRef, spinBy, resetView }
}
