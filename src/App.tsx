import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Bell,
  CarFront,
  Check,
  ChevronRight,
  Clock3,
  CreditCard,
  History,
  Home,
  Info,
  Landmark,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'
import { DEMO_SPOTS } from './data/spots'
import {
  calculateParkingTotal,
  formatCountdown,
  formatDuration,
  formatPlateForDisplay,
  formatVnd,
  isSessionActive,
  isValidPassengerCarPlate,
} from './domain/parking'
import {
  clearNotificationReceipts,
  EXPIRY_REMINDER_MINUTES,
  getNotificationAvailability,
  requestPhoneNotifications,
  scheduleExpiryNotification,
  type NotificationAvailability,
} from './services/notifications'
import { useParkingStore } from './state/useParkingStore'
import type { ParkingSession, ParkingSpot, PaymentMethod, Profile, Vehicle, VehicleBody } from './types'

type Tab = 'home' | 'vehicles' | 'history' | 'profile'

const paymentLabels: Record<PaymentMethod, string> = {
  wallet: 'Ví điện tử',
  'bank-qr': 'QR ngân hàng',
  card: 'Thẻ ngân hàng',
}

const vehicleBodyLabels: Record<VehicleBody, string> = {
  sedan: 'Sedan',
  suv: 'SUV',
  hatchback: 'Hatchback',
  mpv: 'MPV',
}

const durationOptions = Array.from({ length: 8 }, (_, index) => (index + 1) * 15)

function App() {
  const store = useParkingStore()
  const [tab, setTab] = useState<Tab>('home')
  const [parkingOpen, setParkingOpen] = useState(false)
  const [initialCode, setInitialCode] = useState('')
  const [vehicleOpen, setVehicleOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [now, setNow] = useState(Date.now())
  const [notificationStatus, setNotificationStatus] = useState<NotificationAvailability>(getNotificationAvailability)
  const [dismissedReminder, setDismissedReminder] = useState('')
  const [qrHandled, setQrHandled] = useState(false)
  const scannedCode = useMemo(() => new URLSearchParams(window.location.search).get('code') ?? '', [])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!store.state.profile || qrHandled || !/^\d{4}$/.test(scannedCode)) return
    setInitialCode(scannedCode)
    setParkingOpen(true)
    setQrHandled(true)
  }, [qrHandled, scannedCode, store.state.profile])

  useEffect(() => {
    if (notificationStatus !== 'granted') return
    const cleanups = store.state.sessions.map((session) => {
      const vehicle = store.state.vehicles.find((candidate) => candidate.id === session.vehicleId)
      if (!vehicle || !isSessionActive(session)) return () => undefined
      return scheduleExpiryNotification(session, vehicle)
    })
    return () => cleanups.forEach((cleanup) => cleanup())
  }, [notificationStatus, store.state.sessions, store.state.vehicles])

  const activeSession = useMemo(
    () => store.state.sessions.find((session) => isSessionActive(session, now)),
    [store.state.sessions, now],
  )

  const expirySoonSession = activeSession
    && activeSession.endsAt - now <= EXPIRY_REMINDER_MINUTES * 60 * 1000
    && activeSession.id !== dismissedReminder
      ? activeSession
      : undefined

  async function enableNotifications() {
    const result = await requestPhoneNotifications()
    setNotificationStatus(result)
    if (result === 'granted') setToast('Đã bật nhắc hết giờ trên điện thoại')
    else if (result === 'denied') setToast('Thông báo đang bị chặn trong cài đặt trình duyệt')
    else if (result === 'insecure') setToast('Thông báo điện thoại cần phiên bản HTTPS')
    else setToast('Thiết bị này chưa hỗ trợ thông báo web')
    return result
  }

  function openParking(code = '') {
    setInitialCode(code)
    setParkingOpen(true)
  }

  function handleVehicleAdded(vehicle: Vehicle) {
    setVehicleOpen(false)
    setToast(`${vehicle.plate} đã được thêm`)
  }

  if (!store.state.profile) {
    return (
      <Onboarding
        onSubmit={store.saveProfile}
        onDemo={store.loadDemo}
      />
    )
  }

  return (
    <div className="page-canvas">
      <main className="app-shell">
        <AppHeader
          profile={store.state.profile}
          onProfile={() => setTab('profile')}
          onNotifications={() => void enableNotifications()}
        />

        <div className="screen-content">
          {expirySoonSession && (
            <ExpiryReminder
              session={expirySoonSession}
              vehicle={store.state.vehicles.find((vehicle) => vehicle.id === expirySoonSession.vehicleId)}
              now={now}
              onDismiss={() => setDismissedReminder(expirySoonSession.id)}
            />
          )}
          {tab === 'home' && (
            <HomeScreen
              profile={store.state.profile}
              activeSession={activeSession}
              vehicles={store.state.vehicles}
              now={now}
              onPark={openParking}
              onAddVehicle={() => setVehicleOpen(true)}
              onViewVehicles={() => setTab('vehicles')}
              onViewHistory={() => setTab('history')}
            />
          )}
          {tab === 'vehicles' && (
            <VehiclesScreen
              vehicles={store.state.vehicles}
              sessions={store.state.sessions}
              now={now}
              onAdd={() => setVehicleOpen(true)}
              onRemove={(vehicle) => {
                const inUse = store.state.sessions.some(
                  (session) => session.vehicleId === vehicle.id && isSessionActive(session, now),
                )
                if (inUse) {
                  setToast('Không thể xoá xe đang có phiên đỗ')
                  return
                }
                if (window.confirm(`Xoá ${vehicle.plate} khỏi HanPark?`)) {
                  store.removeVehicle(vehicle.id)
                  setToast('Đã xoá xe')
                }
              }}
            />
          )}
          {tab === 'history' && (
            <HistoryScreen
              sessions={store.state.sessions}
              vehicles={store.state.vehicles}
              now={now}
              onPark={() => openParking()}
            />
          )}
          {tab === 'profile' && (
            <ProfileScreen
              profile={store.state.profile}
              vehicleCount={store.state.vehicles.length}
              sessionCount={store.state.sessions.length}
              onReset={() => {
                if (window.confirm('Xoá toàn bộ dữ liệu demo trên thiết bị này?')) {
                  clearNotificationReceipts()
                  store.reset()
                }
              }}
            />
          )}
        </div>

        <BottomNav
          tab={tab}
          onTab={setTab}
          onPark={() => openParking()}
        />

        {parkingOpen && (
          <ParkingFlow
            initialCode={initialCode}
            vehicles={store.state.vehicles}
            sessions={store.state.sessions}
            onClose={() => setParkingOpen(false)}
            onAddVehicle={() => setVehicleOpen(true)}
            onStart={store.startSession}
            notificationStatus={notificationStatus}
            onRequestNotifications={enableNotifications}
          />
        )}

        {vehicleOpen && (
          <AddVehicleModal
            existingVehicles={store.state.vehicles}
            onClose={() => setVehicleOpen(false)}
            onAdd={(vehicle) => handleVehicleAdded(store.addVehicle(vehicle))}
          />
        )}

        {toast && <div className="toast"><Check size={17} />{toast}</div>}
      </main>
    </div>
  )
}

function Brand() {
  return (
    <div className="brand" aria-label="HanPark">
      <span className="brand-mark">P<span /></span>
      <span>HanPark</span>
    </div>
  )
}

function Onboarding({ onSubmit, onDemo }: { onSubmit: (profile: Profile) => void; onDemo: () => void }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || phone.replace(/\D/g, '').length < 9) return
    onSubmit({ name: name.trim(), phone: phone.trim() })
  }

  return (
    <div className="page-canvas onboarding-canvas">
      <main className="app-shell onboarding">
        <div className="onboarding-art" aria-hidden="true">
          <div className="street-lines" />
          <div className="parking-sign"><span>P</span><small>2H</small></div>
          <div className="city-label">HÀ NỘI · 21°02′N</div>
        </div>
        <div className="onboarding-content">
          <Brand />
          <p className="eyebrow">ĐỖ XE THÔNG MINH</p>
          <h1>Thành phố trong tầm tay.</h1>
          <p className="lead">Nhập mã tại ô đỗ, chọn xe và thanh toán trong chưa đầy một phút.</p>

          <form onSubmit={submit} className="stack-form">
            <label>
              Tên của bạn
              <input
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nguyễn Minh Anh"
              />
            </label>
            <label>
              Số điện thoại
              <input
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="0912 345 678"
              />
            </label>
            <button className="primary-button" disabled={!name.trim() || phone.replace(/\D/g, '').length < 9}>
              Bắt đầu <ChevronRight size={19} />
            </button>
          </form>
          <button className="text-button demo-button" type="button" onClick={onDemo}>
            <Sparkles size={16} /> Xem bản demo
          </button>
          <p className="legal-copy">Chỉ dành cho ô tô con · Tối đa 2 giờ mỗi phiên</p>
        </div>
      </main>
    </div>
  )
}

function AppHeader({ profile, onProfile, onNotifications }: {
  profile: Profile
  onProfile: () => void
  onNotifications: () => void
}) {
  return (
    <header className="app-header">
      <Brand />
      <div className="header-actions">
        <button className="icon-button" aria-label="Bật thông báo" onClick={onNotifications}><Bell size={19} /></button>
        <button className="avatar-button" aria-label="Hồ sơ" onClick={onProfile}>
          {profile.name.trim().charAt(0).toUpperCase()}
        </button>
      </div>
    </header>
  )
}

function ExpiryReminder({ session, vehicle, now, onDismiss }: {
  session: ParkingSession
  vehicle?: Vehicle
  now: number
  onDismiss: () => void
}) {
  return (
    <aside className="expiry-reminder" aria-live="polite">
      <span className="expiry-reminder-icon"><Bell size={19} /></span>
      <span>
        <strong>Sắp hết giờ đỗ xe</strong>
        <small>{vehicle?.plate ?? 'Xe của bạn'} còn {formatCountdown(session.endsAt, now)}.</small>
      </span>
      <button onClick={onDismiss} aria-label="Ẩn lời nhắc"><X size={17} /></button>
    </aside>
  )
}

interface HomeProps {
  profile: Profile
  activeSession?: ParkingSession
  vehicles: Vehicle[]
  now: number
  onPark: (code?: string) => void
  onAddVehicle: () => void
  onViewVehicles: () => void
  onViewHistory: () => void
}

function HomeScreen(props: HomeProps) {
  const [code, setCode] = useState('')
  const activeVehicle = props.vehicles.find((vehicle) => vehicle.id === props.activeSession?.vehicleId)
  const firstName = props.profile.name.split(' ').at(-1)

  function submit(event: FormEvent) {
    event.preventDefault()
    props.onPark(code)
  }

  return (
    <section className="home-screen">
      <div className="welcome-row">
        <div>
          <p className="eyebrow">CHÀO {firstName?.toUpperCase()}</p>
          <h1>{props.activeSession ? 'Xe của bạn đang an toàn.' : 'Hôm nay bạn đỗ ở đâu?'}</h1>
        </div>
        <span className="weather-pill">Hà Nội · GMT+7</span>
      </div>

      {props.activeSession && activeVehicle ? (
        <ActiveSessionCard session={props.activeSession} vehicle={activeVehicle} now={props.now} />
      ) : (
        <section className="start-card">
          <div className="start-card-top">
            <div className="mini-sign"><span>P</span></div>
            <div>
              <p className="eyebrow light">BẮT ĐẦU PHIÊN ĐỖ</p>
              <h2>Nhập mã trên biển báo</h2>
            </div>
          </div>
          <form className="code-entry" onSubmit={submit}>
            <div className="code-input-wrap">
              <ScanLine size={21} />
              <input
                aria-label="Mã ô đỗ"
                inputMode="numeric"
                maxLength={4}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
                placeholder="Ví dụ: 1024"
              />
            </div>
            <button aria-label="Tiếp tục" disabled={code.length !== 4}><ChevronRight size={21} /></button>
          </form>
          <div className="demo-codes">
            <span>Thử mã</span>
            {['1024', '2208', '3106'].map((demoCode) => (
              <button key={demoCode} type="button" onClick={() => setCode(demoCode)}>{demoCode}</button>
            ))}
          </div>
        </section>
      )}

      {props.vehicles.length === 0 && (
        <button className="setup-banner" onClick={props.onAddVehicle}>
          <span className="setup-icon"><CarFront size={22} /></span>
          <span><strong>Thêm xe đầu tiên</strong><small>Bạn cần biển số để bắt đầu đỗ xe</small></span>
          <ChevronRight size={20} />
        </button>
      )}

      <div className="section-heading">
        <div><p className="eyebrow">TRUY CẬP NHANH</p><h2>Quản lý chuyến đi</h2></div>
      </div>
      <div className="quick-grid">
        <button onClick={props.onViewVehicles}>
          <span className="quick-icon sage"><CarFront size={21} /></span>
          <strong>Xe của tôi</strong>
          <small>{props.vehicles.length ? `${props.vehicles.length} xe đã lưu` : 'Chưa có xe'}</small>
          <ChevronRight size={17} />
        </button>
        <button onClick={props.onViewHistory}>
          <span className="quick-icon coral"><ReceiptText size={21} /></span>
          <strong>Lịch sử</strong>
          <small>Phiên đỗ & hoá đơn</small>
          <ChevronRight size={17} />
        </button>
      </div>

      <section className="rules-card">
        <div className="rules-number">2H</div>
        <div>
          <p className="eyebrow">QUY TẮC KHU VỰC</p>
          <h3>Tối đa hai giờ</h3>
          <p>50.000 ₫ mỗi giờ, tính theo từng 15 phút. Di chuyển xe khi phiên đỗ kết thúc.</p>
        </div>
      </section>
    </section>
  )
}

function ActiveSessionCard({ session, vehicle, now }: { session: ParkingSession; vehicle: Vehicle; now: number }) {
  const total = session.endsAt - session.startedAt
  const remaining = Math.max(0, session.endsAt - now)
  const progress = Math.max(0, Math.min(100, (remaining / total) * 100))
  const endTime = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(session.endsAt)

  return (
    <section className="active-card">
      <div className="active-card-head">
        <span className="live-dot"><i /> ĐANG ĐỖ</span>
        <span>{vehicle.plate}</span>
      </div>
      <div className="countdown">{formatCountdown(session.endsAt, now)}</div>
      <p className="countdown-label">CÒN LẠI · KẾT THÚC LÚC {endTime}</p>
      <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
      <div className="active-location">
        <MapPin size={18} />
        <span><strong>{session.spot.name}</strong><small>{session.spot.address}, {session.spot.district}</small></span>
      </div>
      <div className="active-meta">
        <span><Clock3 size={15} /> {formatDuration(session.durationMinutes)}</span>
        <span><ReceiptText size={15} /> {formatVnd(session.total)}</span>
      </div>
    </section>
  )
}

function VehiclesScreen({ vehicles, sessions, now, onAdd, onRemove }: {
  vehicles: Vehicle[]
  sessions: ParkingSession[]
  now: number
  onAdd: () => void
  onRemove: (vehicle: Vehicle) => void
}) {
  return (
    <section className="standard-screen">
      <div className="screen-title-row">
        <div><p className="eyebrow">GARA CỦA BẠN</p><h1>Xe của tôi</h1></div>
        <button className="round-add" onClick={onAdd} aria-label="Thêm xe"><Plus size={21} /></button>
      </div>
      {vehicles.length === 0 ? (
        <EmptyState
          icon={<CarFront />}
          title="Chưa có xe nào"
          copy="Thêm ô tô con để bắt đầu thanh toán đỗ xe."
          action="Thêm xe"
          onAction={onAdd}
        />
      ) : (
        <div className="vehicle-list">
          {vehicles.map((vehicle, index) => {
            const active = sessions.some((session) => session.vehicleId === vehicle.id && isSessionActive(session, now))
            return (
              <article className="vehicle-card" key={vehicle.id}>
                <div className={`vehicle-illustration vehicle-${index % 3}`}><CarFront size={48} strokeWidth={1.5} /></div>
                <div className="vehicle-details">
                  <div className="plate-tag">{vehicle.plate}</div>
                  <h3>{vehicle.nickname || vehicleBodyLabels[vehicle.body]}</h3>
                  <p>{vehicleBodyLabels[vehicle.body]} · {vehicle.color}</p>
                  <span className={active ? 'status-chip active' : 'status-chip'}>{active ? 'Đang đỗ' : 'Sẵn sàng'}</span>
                </div>
                <button className="delete-button" onClick={() => onRemove(vehicle)} aria-label={`Xoá ${vehicle.plate}`}>
                  <Trash2 size={17} />
                </button>
              </article>
            )
          })}
        </div>
      )}
      <div className="notice-card"><Info size={18} /><p>HanPark chỉ hỗ trợ sedan, hatchback, SUV và MPV. Xe máy, xe tải và xe bán tải không được chấp nhận.</p></div>
    </section>
  )
}

function HistoryScreen({ sessions, vehicles, now, onPark }: {
  sessions: ParkingSession[]
  vehicles: Vehicle[]
  now: number
  onPark: () => void
}) {
  return (
    <section className="standard-screen">
      <div className="screen-title-row"><div><p className="eyebrow">HOẠT ĐỘNG</p><h1>Lịch sử đỗ xe</h1></div></div>
      {sessions.length === 0 ? (
        <EmptyState
          icon={<History />}
          title="Chưa có phiên đỗ"
          copy="Các phiên đã thanh toán và hoá đơn sẽ xuất hiện tại đây."
          action="Đỗ xe ngay"
          onAction={onPark}
        />
      ) : (
        <div className="history-list">
          {sessions.map((session) => {
            const vehicle = vehicles.find((candidate) => candidate.id === session.vehicleId)
            const active = isSessionActive(session, now)
            const date = new Intl.DateTimeFormat('vi-VN', {
              day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
            }).format(session.startedAt)
            return (
              <article className="history-card" key={session.id}>
                <div className="history-icon"><MapPin size={20} /></div>
                <div className="history-main">
                  <div className="history-title"><h3>{session.spot.name}</h3><strong>{formatVnd(session.total)}</strong></div>
                  <p>{date} · {formatDuration(session.durationMinutes)}</p>
                  <div className="history-footer">
                    <span className="mini-plate">{vehicle?.plate ?? 'Xe đã xoá'}</span>
                    <span className={active ? 'history-status live' : 'history-status'}>{active ? 'Đang đỗ' : 'Hoàn thành'}</span>
                  </div>
                  <small className="receipt-code">{session.receiptCode}</small>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

function ProfileScreen({ profile, vehicleCount, sessionCount, onReset }: {
  profile: Profile
  vehicleCount: number
  sessionCount: number
  onReset: () => void
}) {
  return (
    <section className="standard-screen profile-screen">
      <div className="screen-title-row"><div><p className="eyebrow">TÀI KHOẢN</p><h1>Hồ sơ</h1></div></div>
      <div className="profile-hero">
        <div className="profile-avatar">{profile.name.charAt(0).toUpperCase()}</div>
        <h2>{profile.name}</h2>
        <p>{profile.phone}</p>
      </div>
      <div className="profile-stats">
        <span><strong>{vehicleCount}</strong><small>Xe đã lưu</small></span>
        <span><strong>{sessionCount}</strong><small>Phiên đỗ</small></span>
        <span><strong>2H</strong><small>Giới hạn</small></span>
      </div>
      <div className="settings-list">
        <button><span className="settings-icon"><Wallet size={19} /></span><span><strong>Phương thức thanh toán</strong><small>Ví, QR và thẻ ngân hàng</small></span><ChevronRight size={18} /></button>
        <button><span className="settings-icon"><Bell size={19} /></span><span><strong>Thông báo</strong><small>Nhắc trước khi hết giờ</small></span><ChevronRight size={18} /></button>
        <button><span className="settings-icon"><ShieldCheck size={19} /></span><span><strong>Quyền riêng tư</strong><small>Dữ liệu xe và giao dịch</small></span><ChevronRight size={18} /></button>
      </div>
      <button className="reset-button" onClick={onReset}><LogOut size={18} /> Xoá dữ liệu demo & đăng xuất</button>
      <p className="version-label">HanPark MVP · phiên bản 0.1.0</p>
    </section>
  )
}

function BottomNav({ tab, onTab, onPark }: { tab: Tab; onTab: (tab: Tab) => void; onPark: () => void }) {
  return (
    <nav className="bottom-nav" aria-label="Điều hướng chính">
      <button className={tab === 'home' ? 'selected' : ''} onClick={() => onTab('home')}><Home size={20} /><span>Trang chủ</span></button>
      <button className={tab === 'vehicles' ? 'selected' : ''} onClick={() => onTab('vehicles')}><CarFront size={21} /><span>Xe</span></button>
      <button className="park-action" onClick={onPark}><span><QrCode size={24} /></span><small>Đỗ xe</small></button>
      <button className={tab === 'history' ? 'selected' : ''} onClick={() => onTab('history')}><History size={20} /><span>Lịch sử</span></button>
      <button className={tab === 'profile' ? 'selected' : ''} onClick={() => onTab('profile')}><UserRound size={20} /><span>Tài khoản</span></button>
    </nav>
  )
}

function EmptyState({ icon, title, copy, action, onAction }: {
  icon: React.ReactNode
  title: string
  copy: string
  action: string
  onAction: () => void
}) {
  return (
    <div className="empty-state">
      <span>{icon}</span>
      <h2>{title}</h2>
      <p>{copy}</p>
      <button className="secondary-button" onClick={onAction}>{action}</button>
    </div>
  )
}

interface AddVehicleInput {
  plate: string
  nickname: string
  color: string
  body: VehicleBody
}

function AddVehicleModal({ existingVehicles, onClose, onAdd }: {
  existingVehicles: Vehicle[]
  onClose: () => void
  onAdd: (vehicle: AddVehicleInput) => void
}) {
  const [form, setForm] = useState<AddVehicleInput>({
    plate: '', nickname: '', color: '', body: 'sedan',
  })
  const [error, setError] = useState('')

  function update<K extends keyof AddVehicleInput>(key: K, value: AddVehicleInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    setError('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!isValidPassengerCarPlate(form.plate)) {
      setError('Biển số chưa đúng định dạng ô tô, ví dụ 30A-123.45.')
      return
    }
    const normalized = formatPlateForDisplay(form.plate)
    if (existingVehicles.some((vehicle) => vehicle.plate === normalized)) {
      setError('Biển số này đã có trong tài khoản.')
      return
    }
    if (!form.color.trim()) {
      setError('Vui lòng nhập màu sắc của xe.')
      return
    }
    onAdd({ ...form, plate: normalized })
  }

  return (
    <div className="modal-backdrop top-layer" role="presentation">
      <section className="sheet vehicle-sheet" role="dialog" aria-modal="true" aria-labelledby="vehicle-title">
        <div className="sheet-handle" />
        <header className="sheet-header">
          <div><p className="eyebrow">Ô TÔ CON</p><h2 id="vehicle-title">Thêm xe mới</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        </header>
        <form className="vehicle-form" onSubmit={submit}>
          <label className="full-field plate-field">
            Biển số
            <input
              autoFocus
              value={form.plate}
              onChange={(event) => update('plate', event.target.value.toUpperCase())}
              onBlur={() => form.plate && update('plate', formatPlateForDisplay(form.plate))}
              placeholder="30A-123.45"
              maxLength={12}
            />
          </label>
          <label className="full-field">
            Tên gợi nhớ <small>(không bắt buộc)</small>
            <input value={form.nickname} onChange={(event) => update('nickname', event.target.value)} placeholder="Xe gia đình" />
          </label>
          <div className="two-fields">
            <label>Màu sắc<input value={form.color} onChange={(event) => update('color', event.target.value)} placeholder="Đen" /></label>
            <label>Kiểu xe
              <select value={form.body} onChange={(event) => update('body', event.target.value as VehicleBody)}>
                <option value="sedan">Sedan</option>
                <option value="suv">SUV</option>
                <option value="hatchback">Hatchback</option>
                <option value="mpv">MPV</option>
              </select>
            </label>
          </div>
          {error && <p className="form-error"><Info size={16} />{error}</p>}
          <div className="car-only-note"><ShieldCheck size={18} /><span><strong>Chỉ dành cho ô tô con</strong><small>Không hỗ trợ xe máy, xe tải hoặc xe bán tải.</small></span></div>
          <button className="primary-button" type="submit">Lưu xe <ChevronRight size={19} /></button>
        </form>
      </section>
    </div>
  )
}

type FlowStep = 'code' | 'vehicle' | 'duration' | 'payment' | 'success'

function ParkingFlow({
  initialCode,
  vehicles,
  sessions,
  onClose,
  onAddVehicle,
  onStart,
  notificationStatus,
  onRequestNotifications,
}: {
  initialCode: string
  vehicles: Vehicle[]
  sessions: ParkingSession[]
  onClose: () => void
  onAddVehicle: () => void
  onStart: (vehicleId: string, spot: ParkingSpot, durationMinutes: number, paymentMethod: PaymentMethod) => ParkingSession
  notificationStatus: NotificationAvailability
  onRequestNotifications: () => Promise<NotificationAvailability>
}) {
  const [step, setStep] = useState<FlowStep>('code')
  const [code, setCode] = useState(initialCode)
  const [spot, setSpot] = useState<ParkingSpot | null>(null)
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '')
  const [durationMinutes, setDurationMinutes] = useState(60)
  const [method, setMethod] = useState<PaymentMethod>('wallet')
  const [error, setError] = useState('')
  const [processing, setProcessing] = useState(false)
  const [createdSession, setCreatedSession] = useState<ParkingSession | null>(null)

  useEffect(() => {
    if (!vehicleId && vehicles[0]) setVehicleId(vehicles[0].id)
  }, [vehicleId, vehicles])

  const steps: FlowStep[] = ['code', 'vehicle', 'duration', 'payment']
  const currentIndex = Math.max(0, steps.indexOf(step))
  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === vehicleId)
  const parkingTotal = spot ? calculateParkingTotal(durationMinutes, spot.ratePerHour) : 0

  function validateCode() {
    const found = DEMO_SPOTS.find((candidate) => candidate.code === code)
    if (!found) {
      setError('Không tìm thấy mã này. Kiểm tra lại biển báo tại ô đỗ.')
      return
    }
    if (found.status !== 'active') {
      setError('Ô đỗ này đang tạm ngưng hoạt động.')
      return
    }
    setSpot(found)
    setError('')
    setStep('vehicle')
  }

  function goBack() {
    if (step === 'code') return onClose()
    const previous: Partial<Record<FlowStep, FlowStep>> = {
      vehicle: 'code', duration: 'vehicle', payment: 'duration',
    }
    setStep(previous[step] ?? 'code')
    setError('')
  }

  async function pay() {
    if (!spot || !selectedVehicle) return
    const activeForVehicle = sessions.some(
      (session) => session.vehicleId === selectedVehicle.id && isSessionActive(session),
    )
    if (activeForVehicle) {
      setError('Xe này đang có một phiên đỗ còn hiệu lực.')
      return
    }
    if (notificationStatus === 'default') await onRequestNotifications()
    setProcessing(true)
    setError('')
    window.setTimeout(() => {
      try {
        const session = onStart(selectedVehicle.id, spot, durationMinutes, method)
        setCreatedSession(session)
        setStep('success')
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Không thể bắt đầu phiên đỗ.')
      } finally {
        setProcessing(false)
      }
    }, 700)
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="flow-panel" role="dialog" aria-modal="true" aria-label="Bắt đầu phiên đỗ">
        {step !== 'success' && (
          <>
            <header className="flow-header">
              <button className="icon-button" onClick={goBack} aria-label="Quay lại"><ArrowLeft size={21} /></button>
              <div className="flow-progress" aria-label={`Bước ${currentIndex + 1} trên 4`}>
                {steps.map((item, index) => <span key={item} className={index <= currentIndex ? 'done' : ''} />)}
              </div>
              <button className="icon-button" onClick={onClose} aria-label="Đóng"><X size={21} /></button>
            </header>
          </>
        )}

        <div className="flow-content">
          {step === 'code' && (
            <div className="flow-step">
              <div className="step-icon"><QrCode size={26} /></div>
              <p className="eyebrow">BƯỚC 1 · VỊ TRÍ</p>
              <h1>Mã ô đỗ của bạn?</h1>
              <p className="step-copy">Mã gồm bốn số được in trên biển báo cạnh ô đỗ.</p>
              <label className="large-code-input">
                <span>MÃ Ô ĐỖ</span>
                <input
                  autoFocus
                  inputMode="numeric"
                  maxLength={4}
                  value={code}
                  onChange={(event) => { setCode(event.target.value.replace(/\D/g, '')); setError('') }}
                  placeholder="0000"
                />
              </label>
              <button className="scan-button" type="button" onClick={() => setError('Mở Camera trên điện thoại và quét QR trên cột đỗ xe để vào thẳng màn hình này.')}>
                <ScanLine size={19} /> Cách quét QR
              </button>
              <div className="flow-demo-codes">
                <span>Mã thử nghiệm</span>
                {['1024', '2208', '3106'].map((demoCode) => (
                  <button type="button" key={demoCode} onClick={() => { setCode(demoCode); setError('') }}>{demoCode}</button>
                ))}
              </div>
              {error && <p className="form-error"><Info size={16} />{error}</p>}
              <button className="primary-button flow-cta" disabled={code.length !== 4} onClick={validateCode}>Tiếp tục <ChevronRight size={19} /></button>
            </div>
          )}

          {step === 'vehicle' && spot && (
            <div className="flow-step">
              <LocationSummary spot={spot} />
              <p className="eyebrow">BƯỚC 2 · PHƯƠNG TIỆN</p>
              <h1>Chọn xe đang đỗ</h1>
              <p className="step-copy">Nhân viên kiểm tra phiên đỗ bằng biển số xe.</p>
              {vehicles.length ? (
                <div className="choice-list vehicle-choices">
                  {vehicles.map((vehicle) => (
                    <button
                      key={vehicle.id}
                      className={vehicle.id === vehicleId ? 'chosen' : ''}
                      onClick={() => setVehicleId(vehicle.id)}
                    >
                      <span className="choice-radio"><i /></span>
                      <span className="choice-main"><strong>{vehicle.plate}</strong><small>{vehicle.nickname || vehicleBodyLabels[vehicle.body]} · {vehicle.color}</small></span>
                      <CarFront size={24} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="inline-empty"><CarFront size={30} /><h3>Thêm xe để tiếp tục</h3><p>HanPark cần biển số ô tô để xác nhận thanh toán.</p></div>
              )}
              <button className="add-inline-button" onClick={onAddVehicle}><Plus size={18} /> Thêm ô tô con</button>
              <button className="primary-button flow-cta" disabled={!vehicleId} onClick={() => setStep('duration')}>Tiếp tục <ChevronRight size={19} /></button>
            </div>
          )}

          {step === 'duration' && spot && selectedVehicle && (
            <div className="flow-step">
              <LocationSummary spot={spot} />
              <p className="eyebrow">BƯỚC 3 · THỜI GIAN</p>
              <h1>Bạn cần bao lâu?</h1>
              <p className="step-copy">Cuộn để chọn theo từng 15 phút, tối đa hai giờ.</p>
              <label className="duration-picker">
                <span>THỜI GIAN ĐỖ</span>
                <select
                  aria-label="Thời gian đỗ"
                  value={durationMinutes}
                  onChange={(event) => setDurationMinutes(Number(event.target.value))}
                >
                  {durationOptions.map((minutes) => (
                    <option key={minutes} value={minutes}>{formatDuration(minutes)} — {formatVnd(calculateParkingTotal(minutes, spot.ratePerHour))}</option>
                  ))}
                </select>
                <small>Mỗi nấc 15 phút</small>
              </label>
              <div className="duration-price-card">
                <span><small>Thời lượng</small><strong>{formatDuration(durationMinutes)}</strong></span>
                <span><small>Tạm tính</small><strong>{formatVnd(parkingTotal)}</strong></span>
              </div>
              <div className="price-explainer"><Info size={17} /><span>Đơn giá <strong>{formatVnd(spot.ratePerHour)}/giờ</strong>, tính chính xác theo mỗi 15 phút.</span></div>
              <div className="selection-summary"><span><CarFront size={17} />{selectedVehicle.plate}</span><span><Clock3 size={17} />{formatDuration(durationMinutes)}</span></div>
              <button className="primary-button flow-cta" onClick={() => setStep('payment')}>Xem thanh toán <ChevronRight size={19} /></button>
            </div>
          )}

          {step === 'payment' && spot && selectedVehicle && (
            <div className="flow-step payment-step">
              <p className="eyebrow">BƯỚC 4 · THANH TOÁN</p>
              <h1>Kiểm tra & thanh toán</h1>
              <div className="checkout-card">
                <div className="checkout-location"><span><MapPin size={19} /></span><div><strong>{spot.name}</strong><small>{spot.address}, {spot.district}</small></div></div>
                <div className="checkout-row"><span>Biển số</span><strong className="mini-plate">{selectedVehicle.plate}</strong></div>
                <div className="checkout-row"><span>Thời gian</span><strong>{formatDuration(durationMinutes)}</strong></div>
                <div className="checkout-total"><span>Tổng thanh toán</span><strong>{formatVnd(parkingTotal)}</strong></div>
              </div>
              <h3 className="payment-heading">Phương thức thanh toán</h3>
              <div className="choice-list payment-choices">
                <PaymentChoice id="wallet" selected={method} onSelect={setMethod} icon={<Wallet size={20} />} title="Ví điện tử" subtitle="Thanh toán nhanh trên điện thoại" />
                <PaymentChoice id="bank-qr" selected={method} onSelect={setMethod} icon={<Landmark size={20} />} title="QR ngân hàng" subtitle="Quét bằng ứng dụng ngân hàng" />
                <PaymentChoice id="card" selected={method} onSelect={setMethod} icon={<CreditCard size={20} />} title="Thẻ ngân hàng" subtitle="Thẻ nội địa hoặc quốc tế" />
              </div>
              {error && <p className="form-error"><Info size={16} />{error}</p>}
              <div className={`notification-checkout ${notificationStatus === 'granted' ? 'enabled' : ''}`}>
                <Bell size={18} />
                <span>
                  <strong>Nhắc trước 30 phút</strong>
                  <small>{notificationStatus === 'granted' ? 'Thông báo điện thoại đã bật.' : notificationStatus === 'insecure' ? 'Sẽ hoạt động sau khi triển khai bằng HTTPS.' : 'HanPark sẽ xin quyền thông báo khi thanh toán.'}</small>
                </span>
              </div>
              <div className="secure-copy"><ShieldCheck size={16} /> Bản MVP sử dụng giao dịch mô phỏng an toàn</div>
              <button className="primary-button flow-cta pay-button" disabled={processing} onClick={pay}>
                {processing ? <><span className="spinner" /> Đang xử lý</> : <>Thanh toán {formatVnd(parkingTotal)} <ChevronRight size={19} /></>}
              </button>
            </div>
          )}

          {step === 'success' && createdSession && selectedVehicle && (
            <div className="success-step">
              <div className="success-mark"><Check size={34} /></div>
              <p className="eyebrow">THANH TOÁN THÀNH CÔNG</p>
              <h1>Xe đã được ghi nhận.</h1>
              <p>Phiên đỗ của <strong>{selectedVehicle.plate}</strong> đang có hiệu lực.</p>
              <div className="success-ticket">
                <div><span>KẾT THÚC LÚC</span><strong>{new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(createdSession.endsAt)}</strong></div>
                <div><span>THỜI LƯỢNG</span><strong>{formatDuration(createdSession.durationMinutes)}</strong></div>
                <hr />
                <div className="ticket-location"><MapPin size={18} /><span><strong>{createdSession.spot.name}</strong><small>{createdSession.spot.address}</small></span></div>
                <small className="ticket-code">{createdSession.receiptCode} · {paymentLabels[createdSession.paymentMethod]}</small>
              </div>
              <div className="success-note"><Bell size={18} /><span>Bạn sẽ được nhắc 30 phút trước khi phiên đỗ kết thúc.</span></div>
              <button className="primary-button" onClick={onClose}>Về trang chủ <ChevronRight size={19} /></button>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function LocationSummary({ spot }: { spot: ParkingSpot }) {
  return (
    <div className="location-summary"><span><MapPin size={18} /></span><div><strong>{spot.name}</strong><small>{spot.address}, {spot.district}</small></div><b>#{spot.code}</b></div>
  )
}

function PaymentChoice({ id, selected, onSelect, icon, title, subtitle }: {
  id: PaymentMethod
  selected: PaymentMethod
  onSelect: (method: PaymentMethod) => void
  icon: React.ReactNode
  title: string
  subtitle: string
}) {
  return (
    <button className={selected === id ? 'chosen' : ''} onClick={() => onSelect(id)}>
      <span className="payment-icon">{icon}</span>
      <span className="choice-main"><strong>{title}</strong><small>{subtitle}</small></span>
      <span className="choice-radio"><i /></span>
    </button>
  )
}

export default App
