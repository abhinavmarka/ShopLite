import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { cancelOrder, getOrderById } from '../api'
import { Button } from '../components'

const STEPS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']
const CANCELLABLE = new Set(['PENDING', 'CONFIRMED'])

export function OrderDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const justPlaced = Boolean(location.state?.justPlaced)

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getOrderById(id, controller.signal)
      .then((data) => {
        setOrder(data)
        setError(null)
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'Order not found')
        setLoading(false)
      })
    return () => controller.abort()
  }, [id])

  async function handleCancel() {
    if (!order) return
    setError(null)
    setCancelling(true)
    try {
      const updated = await cancelOrder(order.id)
      setOrder(updated)
    } catch (err) {
      setError(err.message)
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return (
      <section className="container page-section">
        <div className="state-box">Loading order details...</div>
      </section>
    )
  }

  if (error && !order) {
    return (
      <section className="container page-section">
        <div className="state-box error-box">{error}</div>
        <div style={{ marginTop: '16px' }}>
          <Button to="/orders" variant="secondary">
            Back to My Orders
          </Button>
        </div>
      </section>
    )
  }

  const currentStepIdx = STEPS.indexOf(order.status)

  return (
    <section className="container page-section">
      <div style={{ marginBottom: '16px' }}>
        <Button to="/orders" variant="ghost" size="sm">
          ← Back to My Orders
        </Button>
      </div>

      {justPlaced ? (
        <div className="alert alert-success">
          Order placed successfully! Your order ID is <strong>{order.orderNumber}</strong>.
        </div>
      ) : null}

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="section-head">
        <div>
          <h1>Order {order.orderNumber}</h1>
          <p className="muted">
            Placed on {new Date(order.createdAt).toLocaleString()} • Payment: Cash on Delivery
          </p>
        </div>
        <div className="row-actions">
          <span className={`status-badge status-${order.status.toLowerCase()}`}>
            {order.status}
          </span>
          {CANCELLABLE.has(order.status) ? (
            <Button
              variant="danger"
              size="sm"
              disabled={cancelling}
              onClick={handleCancel}
            >
              {cancelling ? 'Cancelling...' : 'Cancel Order'}
            </Button>
          ) : null}
        </div>
      </div>

      {order.status !== 'CANCELLED' ? (
        <div className="card tracker-card">
          {STEPS.map((step, idx) => (
            <div
              key={step}
              className={`tracker-step ${idx <= currentStepIdx ? 'done' : ''}`}
            >
              <span className="tracker-dot" />
              <span>{step}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="two-col-layout" style={{ marginTop: '24px' }}>
        <div className="card form-card">
          <h2>Items</h2>
          <div className="stack-list">
            {order.items.map((item) => (
              <div key={item.id} className="summary-row" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <strong>{item.title}</strong>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    ${Number(item.unitPrice).toFixed(2)} × {item.quantity}
                  </p>
                </div>
                <strong>${(Number(item.unitPrice) * item.quantity).toFixed(2)}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="stack-list">
          <div className="card form-card">
            <h2>Delivery Address</h2>
            <p><strong>{order.shippingName}</strong></p>
            <p className="muted">{order.shippingLine1}</p>
            {order.shippingLine2 ? <p className="muted">{order.shippingLine2}</p> : null}
            <p className="muted">
              {order.shippingCity}, {order.shippingState} {order.shippingPostalCode}
            </p>
            <p className="muted">{order.shippingCountry}</p>
            <p className="muted">Phone: {order.shippingPhone}</p>
          </div>

          <div className="card summary-card">
            <h2>Total</h2>
            <div className="summary-row">
              <span>Subtotal</span>
              <span>${Number(order.subtotal).toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping</span>
              <span>${Number(order.shippingCost).toFixed(2)}</span>
            </div>
            <div className="summary-row summary-total">
              <span>Total</span>
              <span>${Number(order.total).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
