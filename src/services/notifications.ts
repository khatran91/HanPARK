import type { ParkingSession, Vehicle } from '../types'
import { formatCountdown } from '../domain/parking'

export const EXPIRY_REMINDER_MINUTES = 30
const REMINDER_PREFIX = 'hanpark.reminder.sent.'

export type NotificationAvailability = NotificationPermission | 'unsupported' | 'insecure'

export function getNotificationAvailability(): NotificationAvailability {
  if (!('Notification' in window)) return 'unsupported'
  if (!window.isSecureContext) return 'insecure'
  return Notification.permission
}

export async function requestPhoneNotifications(): Promise<NotificationAvailability> {
  const availability = getNotificationAvailability()
  if (availability === 'unsupported' || availability === 'insecure') return availability
  if (availability === 'granted' || availability === 'denied') return availability
  return Notification.requestPermission()
}

export function getExpiryReminderDelay(endsAt: number, now = Date.now()): number {
  const reminderAt = endsAt - EXPIRY_REMINDER_MINUTES * 60 * 1000
  return Math.max(0, reminderAt - now)
}

async function showNotification(title: string, options: NotificationOptions) {
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.ready
    await registration.showNotification(title, options)
    return
  }
  new Notification(title, options)
}

export function scheduleExpiryNotification(session: ParkingSession, vehicle: Vehicle): () => void {
  if (getNotificationAvailability() !== 'granted') return () => undefined

  const receiptKey = `${REMINDER_PREFIX}${session.id}`
  if (localStorage.getItem(receiptKey)) return () => undefined

  const delay = getExpiryReminderDelay(session.endsAt)
  const timeout = window.setTimeout(() => {
    if (Date.now() >= session.endsAt || localStorage.getItem(receiptKey)) return
    localStorage.setItem(receiptKey, new Date().toISOString())
    void showNotification('Phiên đỗ sắp hết hạn', {
      body: `${vehicle.plate} còn ${formatCountdown(session.endsAt)} tại ${session.spot.name}.`,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: `hanpark-${session.id}`,
      data: { url: '/?view=active' },
    })
  }, delay)

  return () => window.clearTimeout(timeout)
}

export function clearNotificationReceipts() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith(REMINDER_PREFIX))
    .forEach((key) => localStorage.removeItem(key))
}
