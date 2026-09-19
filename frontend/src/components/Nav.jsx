import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useApp } from '../store'

const LINKS = [
  { to: '/shop?category=all', label: 'All Footwear' },
  { to: '/shop?category=men', label: 'Men' },
  { to: '/shop?category=women', label: 'Women' },
  { to: '/shop?category=kids', label: 'Kids' },
  { to: '/shop?category=unisex', label: 'Unisex' },
]

export default function Nav() {
  const { user, cart, logout } = useApp()
  const navigate = useNavigate()
  const count = cart?.totals?.item_count || 0

  return (
    <header className="nav">
      <div className="shell nav-inner">
        <Link to="/" className="brand" aria-label="AIRTIGHT home">
          <img src="/images/nike-logo.png" alt="Nike" className="nav-swoosh" />
          <span>AIRTIGHT</span>
          <span>03</span>
        </Link>

        <nav className="nav-links">
          {LINKS.map((link) => (
            <NavLink key={link.label} to={link.to}
                     className={({ isActive }) => (isActive ? 'active' : '')}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="nav-tail">
          {user ? (
            <>
              <Link to="/orders" className="link-underline" style={{ fontSize: 13 }}>
                Orders
              </Link>
              <span className="muted" style={{ fontSize: 13 }}>
                {user.name.split(' ')[0]}
              </span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
          )}

          <button type="button" className="bag-button" onClick={() => navigate('/cart')}>
            Bag
            <span className="bag-count">{count}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
