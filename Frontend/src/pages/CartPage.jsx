import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components'
import { useAuth } from '../context/authContext'
import { useCart } from '../context/cartContext'

export function CartPage() {
  const { isAuthenticated } = useAuth()
  const { cart, cartLoading, updateQuantity, removeItem, clearCart } = useCart()
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)

  async function handleQtyChange(item, nextQty) {
    setError(null)
    setBusyId(item.id)
    try {
      await updateQuantity(item, nextQty)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleRemove(item) {
    setError(null)
    setBusyId(item.id)
    try {
      await removeItem(item)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleClear() {
    setError(null)
    try {
      await clearCart()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section className="container page-section">
      <div className="section-head">
        <div>
          <h1>Shopping Cart</h1>
          <p className="muted">
            {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} in your cart
          </p>
        </div>
        {cart.items.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={handleClear}>
            Clear Cart
          </Button>
        ) : null}
      </div>

      {!isAuthenticated && cart.items.length > 0 ? (
        <div className="alert alert-info">
          Sign in to save your cart to your account and proceed to checkout.
        </div>
      ) : null}

      {error ? <div className="alert alert-error">{error}</div> : null}

      {cartLoading ? (
        <div className="state-box">Loading your cart...</div>
      ) : cart.items.length === 0 ? (
        <div className="state-box">
          <p style={{ marginBottom: '16px' }}>Your shopping cart is empty.</p>
          <Button to="/products" variant="primary">
            Browse Books
          </Button>
        </div>
      ) : (
        <div className="two-col-layout">
          <div className="stack-list">
            {cart.items.map((item) => {
              const isBusy = busyId === item.id
              return (
                <article key={item.id} className="card cart-item-row">
                  <Link
                    to={`/products/${item.product.id}`}
                    className="mini-cover"
                    style={{ backgroundColor: item.product.coverColor || '#2d3a4a' }}
                  >
                    {item.product.title}
                  </Link>

                  <div className="cart-item-info">
                    <Link to={`/products/${item.product.id}`} className="cart-item-title">
                      {item.product.title}
                    </Link>
                    <p className="muted">by {item.product.author}</p>
                    <p className="muted" style={{ fontSize: '0.85rem' }}>
                      ${Number(item.product.price).toFixed(2)} each • {item.product.stock} in stock
                    </p>
                  </div>

                  <div className="cart-item-controls">
                    <div className="qty-stepper">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleQtyChange(item, item.quantity - 1)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </Button>
                      <span className="qty-value">{item.quantity}</span>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isBusy || item.quantity >= item.product.stock}
                        onClick={() => handleQtyChange(item, item.quantity + 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </Button>
                    </div>
                    <strong className="cart-line-total">
                      ${Number(item.lineTotal).toFixed(2)}
                    </strong>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleRemove(item)}
                    >
                      Remove
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>

          <aside className="card summary-card">
            <h2>Order Summary</h2>
            <div className="summary-row">
              <span>Subtotal ({cart.itemCount} items)</span>
              <span>${Number(cart.subtotal).toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping</span>
              <span>Free</span>
            </div>
            <div className="summary-row summary-total">
              <span>Total</span>
              <span>${Number(cart.total).toFixed(2)}</span>
            </div>
            <Button
              to={isAuthenticated ? '/checkout' : '/login'}
              state={isAuthenticated ? undefined : { from: '/checkout' }}
              variant="primary"
              className="full-width"
            >
              {isAuthenticated ? 'Proceed to Checkout' : 'Sign In to Checkout'}
            </Button>
          </aside>
        </div>
      )}
    </section>
  )
}
