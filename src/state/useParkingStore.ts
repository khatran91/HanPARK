import { useEffect, useState } from 'react'
import { calculateParkingTotal, canStartSession, normalizePlate } from '../domain/parking'
import type { AppState, ParkingSession, ParkingSpot, PaymentMethod, Profile, Vehicle } from '../types'

const STORAGE_KEY = 'hanpark.m0.state'
const EMPTY_STATE: AppState = { profile: null, vehicles: [], sessions: [] }

function readState(): AppState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return EMPTY_STATE

    type LegacyVehicle = Vehicle & { make?: string; model?: string }
    type LegacySession = Omit<ParkingSession, 'durationMinutes'> & {
      durationMinutes?: number
      hours?: number
    }
    const parsed = JSON.parse(stored) as {
      profile?: Profile | null
      vehicles?: LegacyVehicle[]
      sessions?: LegacySession[]
    }
    const vehicles = (parsed.vehicles ?? []).map((vehicle) => {
      const { make: _make, model: _model, ...passengerCar } = vehicle
      return passengerCar
    })
    const sessions = (parsed.sessions ?? []).map((session) => {
      const legacyHours = session.hours
      const { hours: _hours, ...currentSession } = session
      return {
        ...currentSession,
        durationMinutes: session.durationMinutes ?? (legacyHours ? legacyHours * 60 : 60),
      }
    })
    return { profile: parsed.profile ?? null, vehicles, sessions }
  } catch {
    return EMPTY_STATE
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function useParkingStore() {
  const [state, setState] = useState<AppState>(readState)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  function saveProfile(profile: Profile) {
    setState((current) => ({ ...current, profile }))
  }

  function addVehicle(input: Omit<Vehicle, 'id' | 'category' | 'createdAt' | 'plate'> & { plate: string }) {
    const vehicle: Vehicle = {
      ...input,
      id: uid('vehicle'),
      plate: normalizePlate(input.plate),
      category: 'passenger-car',
      createdAt: Date.now(),
    }
    setState((current) => ({ ...current, vehicles: [...current.vehicles, vehicle] }))
    return vehicle
  }

  function removeVehicle(vehicleId: string) {
    setState((current) => ({
      ...current,
      vehicles: current.vehicles.filter((vehicle) => vehicle.id !== vehicleId),
    }))
  }

  function startSession(
    vehicleId: string,
    spot: ParkingSpot,
    durationMinutes: number,
    paymentMethod: PaymentMethod,
  ): ParkingSession {
    const vehicle = state.vehicles.find((candidate) => candidate.id === vehicleId)
    if (!vehicle) throw new Error('Không tìm thấy xe đã chọn.')
    const allowed = canStartSession(vehicle, spot, state.sessions)
    if (!allowed.ok) throw new Error(allowed.reason)

    const startedAt = Date.now()
    const session: ParkingSession = {
      id: uid('session'),
      spot,
      vehicleId,
      startedAt,
      endsAt: startedAt + durationMinutes * 60 * 1000,
      durationMinutes,
      total: calculateParkingTotal(durationMinutes, spot.ratePerHour),
      paymentMethod,
      receiptCode: `HP-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`,
    }
    setState((current) => ({ ...current, sessions: [session, ...current.sessions] }))
    return session
  }

  function loadDemo() {
    const demoVehicle: Vehicle = {
      id: 'demo-vehicle',
      plate: '30A-123.45',
      nickname: 'Xe gia đình',
      color: 'Đen',
      body: 'sedan',
      category: 'passenger-car',
      createdAt: Date.now(),
    }
    setState({
      profile: { name: 'Minh Anh', phone: '0912 345 678' },
      vehicles: [demoVehicle],
      sessions: [],
    })
  }

  function reset() {
    localStorage.removeItem(STORAGE_KEY)
    setState(EMPTY_STATE)
  }

  return { state, saveProfile, addVehicle, removeVehicle, startSession, loadDemo, reset }
}
