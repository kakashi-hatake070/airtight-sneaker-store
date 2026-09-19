import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="shell page-body">
      <div className="empty-state">
        <div className="mark">404</div>
        <h1 style={{ fontSize: 24 }}>This page took a wrong turn</h1>
        <p className="muted" style={{ maxWidth: '38ch' }}>
          The link may be old, or the shoe you were looking for has been retired.
        </p>
        <div className="row">
          <Link to="/" className="btn">Back home</Link>
          <Link to="/shop" className="btn btn-ghost">Browse the shop</Link>
        </div>
      </div>
    </div>
  )
}
