import { useEffect, useState } from 'react'
import {
  changePassword,
  createAddress,
  deleteAddress,
  getAddresses,
  setDefaultAddress,
  updateAddress,
  updateProfile,
} from '../api'
import { Button } from '../components'
import { useAuth } from '../context/authContext'

const EMPTY_ADDR = {
  label: '',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  isDefault: false,
}

export function ProfilePage() {
  const { user, setUser } = useAuth()

  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [profileNotice, setProfileNotice] = useState(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordNotice, setPasswordNotice] = useState(null)

  const [addresses, setAddresses] = useState([])
  const [addrLoading, setAddrLoading] = useState(true)
  const [addrNotice, setAddrNotice] = useState(null)
  const [editingAddrId, setEditingAddrId] = useState(null)
  const [addrForm, setAddrForm] = useState(EMPTY_ADDR)

  useEffect(() => {
    const controller = new AbortController()
    getAddresses(controller.signal)
      .then((list) => {
        setAddresses(list)
        setAddrLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setAddrLoading(false)
      })
    return () => controller.abort()
  }, [])

  async function handleProfileSubmit(e) {
    e.preventDefault()
    setProfileNotice(null)
    try {
      const updated = await updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
      })
      setUser(updated)
      setProfileNotice({ type: 'success', text: 'Profile updated.' })
    } catch (err) {
      setProfileNotice({ type: 'error', text: err.message })
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault()
    setPasswordNotice(null)
    try {
      await changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setPasswordNotice({ type: 'success', text: 'Password changed successfully.' })
    } catch (err) {
      setPasswordNotice({ type: 'error', text: err.message })
    }
  }

  function startEditAddress(addr) {
    setEditingAddrId(addr.id)
    setAddrForm({
      label: addr.label || '',
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 || '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country,
      isDefault: addr.isDefault,
    })
  }

  function resetAddressForm() {
    setEditingAddrId(null)
    setAddrForm(EMPTY_ADDR)
  }

  async function handleAddressSubmit(e) {
    e.preventDefault()
    setAddrNotice(null)
    const payload = {
      ...addrForm,
      label: addrForm.label.trim() || null,
      line2: addrForm.line2.trim() || null,
    }

    try {
      if (editingAddrId) {
        await updateAddress(editingAddrId, payload)
        setAddrNotice({ type: 'success', text: 'Address updated.' })
      } else {
        await createAddress(payload)
        setAddrNotice({ type: 'success', text: 'Address added.' })
      }
      const fresh = await getAddresses()
      setAddresses(fresh)
      resetAddressForm()
    } catch (err) {
      setAddrNotice({ type: 'error', text: err.message })
    }
  }

  async function handleSetDefault(id) {
    setAddrNotice(null)
    try {
      await setDefaultAddress(id)
      const fresh = await getAddresses()
      setAddresses(fresh)
    } catch (err) {
      setAddrNotice({ type: 'error', text: err.message })
    }
  }

  async function handleDeleteAddress(id) {
    setAddrNotice(null)
    try {
      await deleteAddress(id)
      const fresh = await getAddresses()
      setAddresses(fresh)
      if (editingAddrId === id) resetAddressForm()
    } catch (err) {
      setAddrNotice({ type: 'error', text: err.message })
    }
  }

  return (
    <section className="container page-section">
      <div className="section-head">
        <div>
          <h1>My Account</h1>
          <p className="muted">
            {user?.email} • Role: <strong>{user?.role}</strong>
          </p>
        </div>
      </div>

      <div className="two-col-even">
        <div className="card form-card">
          <h2>Profile Information</h2>
          {profileNotice ? (
            <div className={`alert ${profileNotice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {profileNotice.text}
            </div>
          ) : null}
          <form className="form-stack" onSubmit={handleProfileSubmit}>
            <label className="field">
              <span>Full Name</span>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Phone</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
              />
            </label>
            <Button type="submit" variant="primary">
              Save Profile
            </Button>
          </form>
        </div>

        <div className="card form-card">
          <h2>Change Password</h2>
          {passwordNotice ? (
            <div className={`alert ${passwordNotice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {passwordNotice.text}
            </div>
          ) : null}
          <form className="form-stack" onSubmit={handlePasswordSubmit}>
            <label className="field">
              <span>Current Password</span>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </label>
            <label className="field">
              <span>New Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <Button type="submit" variant="secondary">
              Update Password
            </Button>
          </form>
        </div>
      </div>

      <div className="two-col-even" style={{ marginTop: '24px' }}>
        <div className="card form-card">
          <h2>Saved Addresses</h2>
          {addrNotice ? (
            <div className={`alert ${addrNotice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {addrNotice.text}
            </div>
          ) : null}

          {addrLoading ? (
            <p className="muted">Loading addresses...</p>
          ) : addresses.length === 0 ? (
            <p className="muted">No saved addresses yet. Add one on the right.</p>
          ) : (
            <div className="stack-list">
              {addresses.map((addr) => (
                <div key={addr.id} className="subcard">
                  <div className="order-card-top">
                    <strong>
                      {addr.fullName}
                      {addr.label ? ` (${addr.label})` : ''}
                    </strong>
                    {addr.isDefault ? <span className="badge">Default</span> : null}
                  </div>
                  <p className="muted" style={{ fontSize: '0.9rem' }}>
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state}{' '}
                    {addr.postalCode}, {addr.country}
                  </p>
                  <p className="muted" style={{ fontSize: '0.88rem', marginBottom: '10px' }}>
                    Phone: {addr.phone}
                  </p>
                  <div className="row-actions">
                    {!addr.isDefault ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleSetDefault(addr.id)}
                      >
                        Set Default
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditAddress(addr)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDeleteAddress(addr.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card form-card">
          <h2>{editingAddrId ? 'Edit Address' : 'Add New Address'}</h2>
          <form className="form-grid" onSubmit={handleAddressSubmit}>
            <label className="field">
              <span>Label (e.g. Home, Work)</span>
              <input
                value={addrForm.label}
                onChange={(e) => setAddrForm((p) => ({ ...p, label: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>Full Name</span>
              <input
                required
                minLength={2}
                value={addrForm.fullName}
                onChange={(e) => setAddrForm((p) => ({ ...p, fullName: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>Phone</span>
              <input
                required
                minLength={7}
                value={addrForm.phone}
                onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>Country</span>
              <input
                required
                minLength={2}
                value={addrForm.country}
                onChange={(e) => setAddrForm((p) => ({ ...p, country: e.target.value }))}
              />
            </label>
            <label className="field field-span-2">
              <span>Address Line 1</span>
              <input
                required
                minLength={3}
                value={addrForm.line1}
                onChange={(e) => setAddrForm((p) => ({ ...p, line1: e.target.value }))}
              />
            </label>
            <label className="field field-span-2">
              <span>Address Line 2 (optional)</span>
              <input
                value={addrForm.line2}
                onChange={(e) => setAddrForm((p) => ({ ...p, line2: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>City</span>
              <input
                required
                minLength={2}
                value={addrForm.city}
                onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>State</span>
              <input
                required
                minLength={2}
                value={addrForm.state}
                onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>Postal Code</span>
              <input
                required
                minLength={3}
                value={addrForm.postalCode}
                onChange={(e) => setAddrForm((p) => ({ ...p, postalCode: e.target.value }))}
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={addrForm.isDefault}
                onChange={(e) => setAddrForm((p) => ({ ...p, isDefault: e.target.checked }))}
              />
              <span>Set as default address</span>
            </label>

            <div className="field-span-2 row-actions">
              <Button type="submit" variant="primary">
                {editingAddrId ? 'Update Address' : 'Add Address'}
              </Button>
              {editingAddrId ? (
                <Button variant="ghost" onClick={resetAddressForm}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}
