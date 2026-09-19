import { useEffect, useRef, useState } from 'react'

export default function HeroRealSneaker({ product, headline }) {
  const containerRef = useRef(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const [isHovered, setIsHovered] = useState(false)

  // Smooth mouse move parallax tilt
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    function handleMouseMove(e) {
      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left - rect.width / 2
      const y = e.clientY - rect.top - rect.height / 2
      // Normalize to -1 .. 1
      const normX = x / (rect.width / 2)
      const normY = y / (rect.height / 2)
      setTilt({
        x: Math.max(-1, Math.min(1, normX)),
        y: Math.max(-1, Math.min(1, normY)),
      })
    }

    function handleMouseLeave() {
      setIsHovered(false)
      setTilt({ x: 0, y: 0 })
    }

    function handleMouseEnter() {
      setIsHovered(true)
    }

    el.addEventListener('mousemove', handleMouseMove)
    el.addEventListener('mouseleave', handleMouseLeave)
    el.addEventListener('mouseenter', handleMouseEnter)

    return () => {
      el.removeEventListener('mousemove', handleMouseMove)
      el.removeEventListener('mouseleave', handleMouseLeave)
      el.removeEventListener('mouseenter', handleMouseEnter)
    }
  }, [])

  const rotateY = tilt.x * 16 // -16deg to +16deg
  const rotateX = -tilt.y * 12 // -12deg to +12deg
  const transZ = isHovered ? 40 : 10

  const imageUrl = product?.image_url || '/images/air-jordan-1-bred-toe.png'

  return (
    <div className="hero-real-stage" ref={containerRef}>
      {/* Floating Depth Orbs */}
      <div className="hero-orb orb-1" />
      <div className="hero-orb orb-2" />
      <div className="hero-orb orb-3" />
      <div className="hero-orb orb-4" />

      {/* Floating Real Sneaker */}
      <div
        className="hero-sneaker-float"
        style={{
          transform: `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(${transZ}px)`,
        }}
      >
        <img
          src={imageUrl}
          alt={product ? product.name : 'Nike Hero Sneaker'}
          className="hero-sneaker-img"
          draggable="false"
        />

        {/* Dynamic Contact Shadow */}
        <div
          className="hero-sneaker-shadow"
          style={{
            transform: `scale(${1 - Math.abs(tilt.y) * 0.15})`,
            opacity: 0.85 - Math.abs(tilt.y) * 0.2,
          }}
        />
      </div>

      {/* Interactive Drag/Hover Badge */}
      <div className="hero-interactive-hint">
        <span className="pulse-dot" />
        <span>Interactive Real Photo &middot; Move cursor to tilt</span>
      </div>
    </div>
  )
}
