import { useEffect, useState } from 'react'
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  getAdminCustomers,
  getAdminOrders,
  getAdminStats,
  getCategories,
  getProducts,
  updateCategory,
  updateOrderStatus,
  updateProduct,
  updateProductStock,
} from '../api'
import { Button } from '../components'

const TABS = ['overview', 'products', 'categories', 'orders', 'customers']
const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']

const EMPTY_PRODUCT = {
  title: '',
  author: '',
  description: '',
  price: '',
  stock: '10',
  categoryId: '',
  isbn: '',
  coverColor: '#2d3a4a',
}

async function fetchDashboardData(signal) {
  const [statsData, productsRes, catsData, ordersRes, customersRes] =
    await Promise.all([
      getAdminStats(signal),
      getProducts({ limit: 50 }, signal),
      getCategories(signal),
      getAdminOrders({ page: 1, limit: 30 }, signal),
      getAdminCustomers(1, 30, signal),
    ])

  return { statsData, productsRes, catsData, ordersRes, customersRes }
}

export function AdminDashboardPage() {
  const [tab, setTab] = useState('overview')
  const [notice, setNotice] = useState(null)

  const [stats, setStats] = useState(null)
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)

  const [editingProductId, setEditingProductId] = useState(null)
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT)

  const [editingCatId, setEditingCatId] = useState(null)
  const [catName, setCatName] = useState('')
  const [catDesc, setCatDesc] = useState('')

  function applyDashboardData({ statsData, productsRes, catsData, ordersRes, customersRes }) {
    setStats(statsData)
    setProducts(productsRes.products)
    setCategories(catsData)
    setOrders(ordersRes.orders)
    setCustomers(customersRes.customers)
    if (catsData.length > 0) {
      setProductForm((prev) =>
        prev.categoryId ? prev : { ...prev, categoryId: String(catsData[0].id) }
      )
    }
    setLoading(false)
  }

  async function refreshAll(signal) {
    const data = await fetchDashboardData(signal)
    applyDashboardData(data)
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchDashboardData(controller.signal)
      .then((data) => {
        setStats(data.statsData)
        setProducts(data.productsRes.products)
        setCategories(data.catsData)
        setOrders(data.ordersRes.orders)
        setCustomers(data.customersRes.customers)
        if (data.catsData.length > 0) {
          setProductForm((prev) =>
            prev.categoryId ? prev : { ...prev, categoryId: String(data.catsData[0].id) }
          )
        }
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setNotice({ type: 'error', text: err.message })
        setLoading(false)
      })
    return () => controller.abort()
  }, [])

  function startEditProduct(p) {
    setEditingProductId(p.id)
    setProductForm({
      title: p.title,
      author: p.author,
      description: p.description,
      price: String(p.price),
      stock: String(p.stock),
      categoryId: String(p.categoryId),
      isbn: p.isbn || '',
      coverColor: p.coverColor || '#2d3a4a',
    })
  }

  function resetProductForm() {
    setEditingProductId(null)
    setProductForm({
      ...EMPTY_PRODUCT,
      categoryId: categories[0] ? String(categories[0].id) : '',
    })
  }

  async function handleProductSubmit(e) {
    e.preventDefault()
    setNotice(null)
    const payload = {
      title: productForm.title.trim(),
      author: productForm.author.trim(),
      description: productForm.description.trim(),
      price: Number(productForm.price),
      stock: Number(productForm.stock),
      categoryId: Number(productForm.categoryId),
      isbn: productForm.isbn.trim() || null,
      coverColor: productForm.coverColor || '#2d3a4a',
    }

    try {
      if (editingProductId) {
        await updateProduct(editingProductId, payload)
        setNotice({ type: 'success', text: 'Book updated.' })
      } else {
        await createProduct(payload)
        setNotice({ type: 'success', text: 'Book created.' })
      }
      resetProductForm()
      await refreshAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  async function handleQuickStock(product, delta) {
    setNotice(null)
    const nextStock = Math.max(0, product.stock + delta)
    try {
      await updateProductStock(product.id, nextStock)
      await refreshAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  async function handleDeleteProduct(id) {
    setNotice(null)
    try {
      await deleteProduct(id)
      setNotice({ type: 'success', text: 'Book deleted.' })
      await refreshAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  async function handleCategorySubmit(e) {
    e.preventDefault()
    setNotice(null)
    try {
      if (editingCatId) {
        await updateCategory(editingCatId, {
          name: catName.trim(),
          description: catDesc.trim() || null,
        })
        setNotice({ type: 'success', text: 'Category updated.' })
      } else {
        await createCategory({
          name: catName.trim(),
          description: catDesc.trim() || null,
        })
        setNotice({ type: 'success', text: 'Category created.' })
      }
      setEditingCatId(null)
      setCatName('')
      setCatDesc('')
      await refreshAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  async function handleDeleteCategory(id) {
    setNotice(null)
    try {
      await deleteCategory(id)
      setNotice({ type: 'success', text: 'Category deleted.' })
      await refreshAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  async function handleOrderStatusChange(orderId, status) {
    setNotice(null)
    try {
      await updateOrderStatus(orderId, status)
      setNotice({ type: 'success', text: 'Order status updated.' })
      await refreshAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  return (
    <section className="container page-section">
      <div className="section-head">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="muted">Manage books, categories, inventory, orders, and customers.</p>
        </div>
        <div className="genre-filters">
          {TABS.map((t) => (
            <Button
              key={t}
              variant="pill"
              size="sm"
              active={tab === t}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {notice ? (
        <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {notice.text}
        </div>
      ) : null}

      {loading ? (
        <div className="state-box">Loading dashboard...</div>
      ) : null}

      {!loading && tab === 'overview' && stats ? (
        <div className="stack-list">
          <div className="stats-grid">
            <div className="card stat-card">
              <span className="muted">Total Books</span>
              <strong>{stats.totalProducts}</strong>
            </div>
            <div className="card stat-card">
              <span className="muted">Customers</span>
              <strong>{stats.totalCustomers}</strong>
            </div>
            <div className="card stat-card">
              <span className="muted">Total Orders</span>
              <strong>{stats.totalOrders}</strong>
            </div>
            <div className="card stat-card">
              <span className="muted">Gross Sales</span>
              <strong>${Number(stats.totalRevenue).toFixed(2)}</strong>
            </div>
          </div>

          <div className="two-col-even">
            <div className="card form-card">
              <h2>Orders by Status</h2>
              {Object.keys(stats.statusBreakdown).length === 0 ? (
                <p className="muted">No orders yet.</p>
              ) : (
                <div className="stack-list">
                  {Object.entries(stats.statusBreakdown).map(([status, count]) => (
                    <div key={status} className="summary-row">
                      <span>{status}</span>
                      <strong>{count}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card form-card">
              <h2>Low Stock Books (≤ 5)</h2>
              {stats.lowStockBooks.length === 0 ? (
                <p className="muted">All books are well stocked.</p>
              ) : (
                <div className="stack-list">
                  {stats.lowStockBooks.map((b) => (
                    <div key={b.id} className="summary-row">
                      <span>
                        {b.title} ({b.author})
                      </span>
                      <strong>{b.stock} left</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {!loading && tab === 'products' ? (
        <div className="two-col-layout">
          <div className="stack-list">
            {products.map((p) => (
              <article key={p.id} className="card admin-row">
                <div>
                  <strong>{p.title}</strong>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    by {p.author} • {p.genre} • ${Number(p.price).toFixed(2)} • Stock: {p.stock}
                  </p>
                </div>
                <div className="row-actions">
                  <Button variant="secondary" size="sm" onClick={() => handleQuickStock(p, -1)}>
                    −1
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => handleQuickStock(p, 1)}>
                    +1
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => startEditProduct(p)}>
                    Edit
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => handleDeleteProduct(p.id)}>
                    Delete
                  </Button>
                </div>
              </article>
            ))}
          </div>

          <div className="card form-card">
            <h2>{editingProductId ? 'Edit Book' : 'Add Book'}</h2>
            <form className="form-stack" onSubmit={handleProductSubmit}>
              <label className="field">
                <span>Title</span>
                <input
                  required
                  value={productForm.title}
                  onChange={(e) => setProductForm((p) => ({ ...p, title: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>Author</span>
                <input
                  required
                  value={productForm.author}
                  onChange={(e) => setProductForm((p) => ({ ...p, author: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>Category</span>
                <select
                  required
                  value={productForm.categoryId}
                  onChange={(e) => setProductForm((p) => ({ ...p, categoryId: e.target.value }))}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>Price ($)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm((p) => ({ ...p, price: e.target.value }))}
                  />
                </label>
                <label className="field">
                  <span>Stock</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.stock}
                    onChange={(e) => setProductForm((p) => ({ ...p, stock: e.target.value }))}
                  />
                </label>
              </div>
              <label className="field">
                <span>Cover Color</span>
                <input
                  type="color"
                  value={productForm.coverColor}
                  onChange={(e) => setProductForm((p) => ({ ...p, coverColor: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>Description</span>
                <textarea
                  rows={3}
                  required
                  value={productForm.description}
                  onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                />
              </label>
              <div className="row-actions">
                <Button type="submit" variant="primary">
                  {editingProductId ? 'Save Book' : 'Create Book'}
                </Button>
                {editingProductId ? (
                  <Button variant="ghost" onClick={resetProductForm}>
                    Cancel
                  </Button>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {!loading && tab === 'categories' ? (
        <div className="two-col-even">
          <div className="stack-list">
            {categories.map((c) => (
              <article key={c.id} className="card admin-row">
                <div>
                  <strong>{c.name}</strong>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    {c._count?.products ?? 0} books • {c.description || 'No description'}
                  </p>
                </div>
                <div className="row-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingCatId(c.id)
                      setCatName(c.name)
                      setCatDesc(c.description || '')
                    }}
                  >
                    Edit
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => handleDeleteCategory(c.id)}>
                    Delete
                  </Button>
                </div>
              </article>
            ))}
          </div>

          <div className="card form-card">
            <h2>{editingCatId ? 'Edit Category' : 'Add Category'}</h2>
            <form className="form-stack" onSubmit={handleCategorySubmit}>
              <label className="field">
                <span>Name</span>
                <input
                  required
                  minLength={2}
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Description</span>
                <input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                />
              </label>
              <div className="row-actions">
                <Button type="submit" variant="primary">
                  {editingCatId ? 'Save Category' : 'Create Category'}
                </Button>
                {editingCatId ? (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditingCatId(null)
                      setCatName('')
                      setCatDesc('')
                    }}
                  >
                    Cancel
                  </Button>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {!loading && tab === 'orders' ? (
        <div className="stack-list">
          {orders.length === 0 ? (
            <div className="state-box">No orders placed yet.</div>
          ) : (
            orders.map((o) => (
              <article key={o.id} className="card admin-row">
                <div>
                  <strong>{o.orderNumber}</strong>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    {o.user?.name} ({o.user?.email}) • ${Number(o.total).toFixed(2)} •{' '}
                    {new Date(o.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="row-actions">
                  <select
                    className="select-input"
                    value={o.status}
                    disabled={o.status === 'CANCELLED'}
                    onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                    aria-label={`Order ${o.orderNumber} status`}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <Button to={`/orders/${o.id}`} variant="secondary" size="sm">
                    Details
                  </Button>
                </div>
              </article>
            ))
          )}
        </div>
      ) : null}

      {!loading && tab === 'customers' ? (
        <div className="stack-list">
          {customers.length === 0 ? (
            <div className="state-box">No registered customers yet.</div>
          ) : (
            customers.map((c) => (
              <article key={c.id} className="card admin-row">
                <div>
                  <strong>{c.name}</strong>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    {c.email} {c.phone ? `• ${c.phone}` : ''}
                  </p>
                </div>
                <div className="row-actions">
                  <span className="badge">{c._count?.orders ?? 0} orders</span>
                  <span className="muted" style={{ fontSize: '0.85rem' }}>
                    Joined {new Date(c.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      ) : null}
    </section>
  )
}
