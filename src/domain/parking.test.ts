import { describe, expect, it } from 'vitest'
import type { ParkingSession, ParkingSpot, Vehicle } from '../types'
import {
  calculateParkingTotal,
  canStartSession,
  formatCountdown,
  isSessionActive,
  isValidPassengerCarPlate,
  normalizePlate,
  validateDuration,
} from './parking'

const vehicle: Vehicle = {
  id: 'car-1',
  plate: '30A-123.45',
  nickname: 'Xe gia đình',
  color: 'Đen',
  body: 'sedan',
  category: 'passenger-car',
  createdAt: 0,
}

const spot: ParkingSpot = {
  id: 'spot-1',
  code: '1024',
  name: 'Test',
  address: 'Test',
  district: 'Hà Nội',
  ratePerHour: 50_000,
  maxHours: 2,
  status: 'active',
}

describe('parking rules', () => {
  it('normalizes and validates Vietnamese passenger-car plates', () => {
    expect(normalizePlate('30a 12345')).toBe('30A-123.45')
    expect(isValidPassengerCarPlate('30A-123.45')).toBe(true)
    expect(isValidPassengerCarPlate('29-X1 123.45')).toBe(false)
    expect(isValidPassengerCarPlate('29C-123.45')).toBe(false)
    expect(isValidPassengerCarPlate('invalid')).toBe(false)
  })

  it('only allows 15-minute intervals up to two hours', () => {
    expect(validateDuration(15)).toBe(true)
    expect(validateDuration(75)).toBe(true)
    expect(validateDuration(120)).toBe(true)
    expect(validateDuration(10)).toBe(false)
    expect(validateDuration(135)).toBe(false)
    expect(() => calculateParkingTotal(135)).toThrow()
  })

  it('prorates 50,000 VND per hour in 15-minute increments', () => {
    expect(calculateParkingTotal(15)).toBe(12_500)
    expect(calculateParkingTotal(60)).toBe(50_000)
    expect(calculateParkingTotal(75)).toBe(62_500)
    expect(calculateParkingTotal(120)).toBe(100_000)
  })

  it('prevents a vehicle from having two active sessions', () => {
    const now = 1_000_000
    const active: ParkingSession = {
      id: 'session-1',
      spot,
      vehicleId: vehicle.id,
      startedAt: now - 1000,
      endsAt: now + 1000,
      durationMinutes: 60,
      total: 50_000,
      paymentMethod: 'wallet',
      receiptCode: 'HP-1',
    }
    expect(isSessionActive(active, now)).toBe(true)
    expect(canStartSession(vehicle, spot, [active], now).ok).toBe(false)
  })

  it('formats the live countdown safely at expiry', () => {
    expect(formatCountdown(3_661_000, 0)).toBe('01:01:01')
    expect(formatCountdown(0, 1)).toBe('00:00:00')
  })
})
