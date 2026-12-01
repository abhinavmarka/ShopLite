import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { useCart } from '../context/cartContext'
import { Button } from './Button'
import './Navbar.css'

export function Navbar({
  brandName = 'ShopLite',
  brandTag = 'Bookstore',
}) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth()
  const { cart } = useCart()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="navbar-brand">
          <span className="navbar-brand-mark" aria-hidden="true">S</span>
          <span className="navbar-brand-name">{brandName}</span>
          {brandTag ? <span className="navbar-brand-tag">{brandTag}</span> : null}
        </Link>

        <nav className="navbar-links" aria-label="Primary">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'is-active' : '')}>
            Home
          </NavLink>
          <NavLink to="/products" className={({ isActive }) => (isActive ? 'is-active' : '')}>
            Books
          </NavLink>
          {isAuthenticated ? (
            <NavLink to="/orders" className={({ isActive }) => (isActive ? 'is-active' : '')}>
              My Orders
            </NavLink>
          ) : null}
          {isAdmin ? (
            <NavLink to="/admin" className={({ isActive }) => (isActive ? 'is-active' : '')}>
              Admin
            </NavLink>
          ) : null}
        </nav>

        <div className="navbar-actions">
          <Button
            to="/cart"
            variant="pill"
            size="sm"
            className="navbar-cart"
            aria-label={`Shopping cart with ${cart.itemCount} items`}
          >
            <span>Cart</span>
            <span key={cart.itemCount} className="navbar-cart-count">
              {cart.itemCount}
            </span>
          </Button>

          {isAuthenticated ? (
            <>
              <Button to="/profile" variant="ghost" size="sm">
                {user.name.split(' ')[0]}
              </Button>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">
                Login
              </Button>
              <Button to="/register" variant="primary" size="sm">
                Register
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
