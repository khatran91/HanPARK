import type { ParkingSession, ParkingSpot, Vehicle } from '../types'

export const RATE_PER_HOUR = 50_000
export const MIN_DURATION_MINUTES = 15
export const DURATION_INTERVAL_MINUTES = 15
export const MAX_DURATION_MINUTES = 120

export function normalizePlate(value: string): string {
  const cleaned = value.toUpperCase().replace(/[^0-9A-Z]/g, '')
  if (cleaned.length < 7) return value.toUpperCase().trim()

  const province = cleaned.slice(0, 2)
  const seriesLength = cleaned.length - 7
  const series = cleaned.slice(2, 2 + seriesLength)
  const digits = cleaned.slice(2 + seriesLength)

  return `${province}${series}-${digits.slice(0, 3)}.${digits.slice(3)}`
}

export function isValidPassengerCarPlate(value: string): boolean {
  const cleaned = value.toUpperCase().replace(/[^0-9A-Z]/g, '')
  const match = cleaned.match(/^\d{2}([A-Z]{1,2})\d{5}$/)
  if (!match) return false

  // C and D are reserved for goods vehicles in the common Vietnamese plate series.
  return !['C', 'D'].includes(match[1])
}

export function validateDuration(minutes: number): boolean {
  return Number.isInteger(minutes)
    && minutes >= MIN_DURATION_MINUTES
    && minutes <= MAX_DURATION_MINUTES
    && minutes % DURATION_INTERVAL_MINUTES === 0
}

export function calculateParkingTotal(minutes: number, rate = RATE_PER_HOUR): number {
  if (!validateDuration(minutes)) {
    throw new Error('Parking duration must use 15-minute intervals up to two hours.')
  }
  return (minutes / 60) * rate
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (!hours) return `${remainder} phút`
  if (!remainder) return `${hours} giờ`
  return `${hours} giờ ${remainder} phút`
}

export function isSessionActive(session: ParkingSession, now = Date.now()): boolean {
  return session.startedAt <= now && session.endsAt > now
}

export function canStartSession(
  vehicle: Vehicle,
  spot: ParkingSpot,
  sessions: ParkingSession[],
  now = Date.now(),
): { ok: true } | { ok: false; reason: string } {
  if (vehicle.category !== 'passenger-car') {
    return { ok: false, reason: 'HanPark chỉ dành cho ô tô con.' }
  }
  if (spot.status !== 'active') {
    return { ok: false, reason: 'Ô đỗ này hiện không nhận thanh toán.' }
  }
  if (sessions.some((session) => session.vehicleId === vehicle.id && isSessionActive(session, now))) {
    return { ok: false, reason: 'Xe này đang có một phiên đỗ còn hiệu lực.' }
  }
  return { ok: true }
}

export function formatVnd(value: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
}

export function formatPlateForDisplay(value: string): string {
  return normalizePlate(value)
}

export function getRemainingParts(endsAt: number, now = Date.now()) {
  const remaining = Math.max(0, endsAt - now)
  const totalSeconds = Math.floor(remaining / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return { remaining, hours, minutes, seconds }
}

export function formatCountdown(endsAt: number, now = Date.now()): string {
  const { hours, minutes, seconds } = getRemainingParts(endsAt, now)
  return [hours, minutes, seconds].map((part) => part.toString().padStart(2, '0')).join(':')
}
