import { useCallback, useEffect, useState } from 'react'
import {
  addCartItem,
  clearRemoteCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from '../api'
import { useAuth } from './authContext'
import { CartContext } from './cartContext'

const GUEST_CART_KEY = 'shoplite_guest_cart'
const EMPTY_CART = { id: null, items: [], itemCount: 0, subtotal: 0, total: 0 }

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY)
    const items = raw ? JSON.parse(raw) : []
    return buildGuestCart(Array.isArray(items) ? items : [])
  } catch {
    return EMPTY_CART
  }
}

function buildGuestCart(items) {
  const normalized = items.map((item) => {
    const unitPrice = Number(item.product.price)
    return {
      ...item,
      lineTotal: Number((unitPrice * item.quantity).toFixed(2)),
    }
  })
  const subtotal = Number(
    normalized.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  )
  const itemCount = normalized.reduce((sum, item) => sum + item.quantity, 0)
  return { id: null, items: normalized, itemCount, subtotal, total: subtotal }
}

function saveGuestItems(items) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
}

export function CartProvider({ children }) {
  const { isAuthenticated, authLoading } = useAuth()
  const [cart, setCart] = useState(() => readGuestCart())
  const [cartLoading, setCartLoading] = useState(false)

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(readGuestCart())
      return
    }
    setCartLoading(true)
    try {
      const serverCart = await getCart()
      setCart(serverCart)
    } finally {
      setCartLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (authLoading) return

    if (!isAuthenticated) {
      Promise.resolve().then(() => setCart(readGuestCart()))
      return
    }

    const controller = new AbortController()
    const syncAndFetch = async () => {
      const guestItems = readGuestCart().items
      if (guestItems.length > 0) {
        for (const item of guestItems) {
          try {
            await addCartItem(item.productId, item.quantity)
          } catch {
            // Skip items that exceed stock or no longer exist
          }
        }
        localStorage.removeItem(GUEST_CART_KEY)
      }
      return getCart(controller.signal)
    }

    syncAndFetch()
      .then((serverCart) => {
        setCart(serverCart)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
      })

    return () => controller.abort()
  }, [isAuthenticated, authLoading])

  async function addItem(product, quantity = 1) {
    if (isAuthenticated) {
      const updated = await addCartItem(product.id, quantity)
      setCart(updated)
      return updated
    }

    const current = readGuestCart().items
    const existing = current.find((item) => item.productId === product.id)
    const nextQty = (existing?.quantity || 0) + quantity
    if (product.stock !== undefined && nextQty > product.stock) {
      throw new Error(
        `Only ${product.stock} copies of "${product.title}" are available in stock`
      )
    }

    const nextItems = existing
      ? current.map((item) =>
          item.productId === product.id ? { ...item, quantity: nextQty } : item
        )
      : [
          ...current,
          {
            id: `guest-${product.id}`,
            productId: product.id,
            quantity,
            product,
          },
        ]
    saveGuestItems(nextItems)
    const nextCart = buildGuestCart(nextItems)
    setCart(nextCart)
    return nextCart
  }

  async function updateQuantity(item, quantity) {
    if (isAuthenticated) {
      const updated = await updateCartItem(item.id, quantity)
      setCart(updated)
      return updated
    }

    const current = readGuestCart().items
    if (quantity <= 0) {
      const nextItems = current.filter((i) => i.id !== item.id)
      saveGuestItems(nextItems)
      const nextCart = buildGuestCart(nextItems)
      setCart(nextCart)
      return nextCart
    }

    if (item.product?.stock !== undefined && quantity > item.product.stock) {
      throw new Error(
        `Only ${item.product.stock} copies of "${item.product.title}" are available in stock`
      )
    }

    const nextItems = current.map((i) =>
      i.id === item.id ? { ...i, quantity } : i
    )
    saveGuestItems(nextItems)
    const nextCart = buildGuestCart(nextItems)
    setCart(nextCart)
    return nextCart
  }

  async function removeItem(item) {
    if (isAuthenticated) {
      const updated = await removeCartItem(item.id)
      setCart(updated)
      return updated
    }

    const nextItems = readGuestCart().items.filter((i) => i.id !== item.id)
    saveGuestItems(nextItems)
    const nextCart = buildGuestCart(nextItems)
    setCart(nextCart)
    return nextCart
  }

  async function clearCart() {
    if (isAuthenticated) {
      const updated = await clearRemoteCart()
      setCart(updated)
      return updated
    }
    localStorage.removeItem(GUEST_CART_KEY)
    setCart(EMPTY_CART)
    return EMPTY_CART
  }

  function getItemQuantity(productId) {
    const found = cart.items.find((item) => item.productId === productId)
    return found ? found.quantity : 0
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        cartLoading,
        refreshCart,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        getItemQuantity,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}
