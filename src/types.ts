export type VehicleBody = 'sedan' | 'suv' | 'hatchback' | 'mpv'

export interface Vehicle {
  id: string
  plate: string
  nickname: string
  color: string
  body: VehicleBody
  category: 'passenger-car'
  createdAt: number
}

export interface ParkingSpot {
  id: string
  code: string
  name: string
  address: string
  district: string
  ratePerHour: number
  maxHours: number
  status: 'active' | 'inactive'
}

export type PaymentMethod = 'wallet' | 'bank-qr' | 'card'

export interface ParkingSession {
  id: string
  spot: ParkingSpot
  vehicleId: string
  startedAt: number
  endsAt: number
  durationMinutes: number
  total: number
  paymentMethod: PaymentMethod
  receiptCode: string
}

export interface Profile {
  name: string
  phone: string
}

export interface AppState {
  profile: Profile | null
  vehicles: Vehicle[]
  sessions: ParkingSession[]
}
