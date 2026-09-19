/**
 * Global app state: the signed-in user, the cart, and toast messages.
 *
 * React Context plus useState is enough here. Redux would add a lot of
 * ceremony for three pieces of state, and the cart is authoritative on the
 * server anyway -- every mutation returns the whole recalculated cart, so the
 * client never has to reimplement pricing rules.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, ApiError, tokenStore } from './api'

const AppContext = createContext(null)

const EMPTY_CART = { items: [], totals: { item_count: 0, total_paise: 0, total_display: '0.00' } }

export function AppProvider({ children }) {
  const [user, setUser] = useState(null)
  const [cart, setCart] = useState(EMPTY_CART)
  const [booting, setBooting] = useState(true)
  const [toasts, setToasts] = useState([])

  const toast = useCallback((message, tone = 'info') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((current) => [...current, { id, message, tone }])
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), 3800)
  }, [])

  const refreshCart = useCallback(async () => {
    if (!tokenStore.get()) {
      setCart(EMPTY_CART)
      return
    }
    try {
      setCart(await api.cart())
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        tokenStore.clear()
        setUser(null)
        setCart(EMPTY_CART)
      }
    }
  }, [])

  // On first load, exchange any stored token for the current user. This is why
  // a refresh keeps you signed in.
  useEffect(() => {
    let cancelled = false
    async function boot() {
      if (!tokenStore.get()) {
        setBooting(false)
        return
      }
      try {
        const { user: me } = await api.me()
        if (cancelled) return
        setUser(me)
        await refreshCart()
      } catch {
        tokenStore.clear()
      } finally {
        if (!cancelled) setBooting(false)
      }
    }
    boot()
    return () => {
      cancelled = true
    }
  }, [refreshCart])

  const finishAuth = useCallback(async ({ token, user: who }) => {
    tokenStore.set(token)
    setUser(who)
    await refreshCart()
    return who
  }, [refreshCart])

  const login = useCallback(
    async (email, password) => finishAuth(await api.login({ email, password })),
    [finishAuth],
  )

  const register = useCallback(
    async (name, email, password) => finishAuth(await api.register({ name, email, password })),
    [finishAuth],
  )

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setCart(EMPTY_CART)
    toast('Signed out. See you soon.')
  }, [toast])

  const addToCart = useCallback(
    async (payload) => {
      const next = await api.addToCart(payload)
      setCart(next)
      return next
    },
    [],
  )

  const setQty = useCallback(async (itemId, qty) => {
    setCart(await api.setQty(itemId, qty))
  }, [])

  const removeItem = useCallback(async (itemId) => {
    setCart(await api.removeItem(itemId))
    toast('Removed from your bag.')
  }, [toast])

  const value = useMemo(
    () => ({
      user, cart, booting, toasts, toast,
      login, register, logout,
      addToCart, setQty, removeItem, refreshCart,
      setCart,
    }),
    [user, cart, booting, toasts, toast, login, register, logout, addToCart, setQty, removeItem, refreshCart],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside <AppProvider>')
  return context
}
