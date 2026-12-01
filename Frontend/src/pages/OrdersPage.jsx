import { useEffect, useState } from 'react'
import { cancelOrder, getMyOrders } from '../api'
import { Button } from '../components'

const CANCELLABLE = new Set(['PENDING', 'CONFIRMED'])

export function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [cancellingId, setCancellingId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getMyOrders(page, 10, controller.signal)
      .then((res) => {
        setOrders(res.orders)
        setMeta(res.meta || { page: 1, totalPages: 1 })
        setError(null)
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'Failed to load orders')
        setLoading(false)
      })
    return () => controller.abort()
  }, [page])

  async function handleCancel(orderId) {
    setError(null)
    setCancellingId(orderId)
    try {
      const updated = await cancelOrder(orderId)
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)))
    } catch (err) {
      setError(err.message)
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="container page-section">
      <div className="section-head">
        <div>
          <h1>My Orders</h1>
          <p className="muted">Track your ShopLite orders and delivery status.</p>
        </div>
        <Button to="/products" variant="secondary" size="sm">
          Shop More Books
        </Button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {loading ? (
        <div className="state-box">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="state-box">
          <p style={{ marginBottom: '16px' }}>You haven't placed any orders yet.</p>
          <Button to="/products" variant="primary">
            Explore Books
          </Button>
        </div>
      ) : (
        <div className="stack-list">
          {orders.map((order) => (
            <article key={order.id} className="card order-card">
              <div className="order-card-top">
                <div>
                  <strong>{order.orderNumber}</strong>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    Placed {new Date(order.createdAt).toLocaleDateString()} •{' '}
                    {order.items.length} {order.items.length === 1 ? 'title' : 'titles'}
                  </p>
                </div>
                <span className={`status-badge status-${order.status.toLowerCase()}`}>
                  {order.status}
                </span>
              </div>

              <div className="order-card-bottom">
                <span>
                  Total: <strong>${Number(order.total).toFixed(2)}</strong> (COD)
                </span>
                <div className="row-actions">
                  {CANCELLABLE.has(order.status) ? (
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={cancellingId === order.id}
                      onClick={() => handleCancel(order.id)}
                    >
                      {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                    </Button>
                  ) : null}
                  <Button to={`/orders/${order.id}`} variant="secondary" size="sm">
                    View Details
                  </Button>
                </div>
              </div>
            </article>
          ))}

          {meta.totalPages > 1 ? (
            <div className="pagination">
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => {
                  setLoading(true)
                  setPage((p) => p - 1)
                }}
              >
                Previous
              </Button>
              <span className="muted">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => {
                  setLoading(true)
                  setPage((p) => p + 1)
                }}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
