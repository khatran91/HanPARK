import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { ParkingSession, Vehicle } from '../types'
import { formatCountdown } from '../domain/parking'

export const EXPIRY_REMINDER_MINUTES = 30
const REMINDER_PREFIX = 'hanpark.reminder.sent.'
const APP_ICON_URL = `${import.meta.env.BASE_URL}icon.svg`

function getActiveParkingUrl(): string {
  return new URL(`${import.meta.env.BASE_URL}?view=active`, window.location.origin).toString()
}

export type NotificationAvailability = NotificationPermission | 'unsupported' | 'insecure'

export function getNotificationAvailability(): NotificationAvailability {
  if (Capacitor.isNativePlatform()) return 'default'
  if (!('Notification' in window)) return 'unsupported'
  if (!window.isSecureContext) return 'insecure'
  return Notification.permission
}

export async function requestPhoneNotifications(): Promise<NotificationAvailability> {
  if (Capacitor.isNativePlatform()) {
    const current = await LocalNotifications.checkPermissions()
    if (current.display === 'granted' || current.display === 'denied') return current.display
    const requested = await LocalNotifications.requestPermissions()
    return requested.display === 'granted' || requested.display === 'denied'
      ? requested.display
      : 'default'
  }

  const availability = getNotificationAvailability()
  if (availability === 'unsupported' || availability === 'insecure') return availability
  if (availability === 'granted' || availability === 'denied') return availability
  return Notification.requestPermission()
}

export function getNativeNotificationId(sessionId: string): number {
  let hash = 0
  for (const character of sessionId) hash = (hash * 31 + character.charCodeAt(0)) | 0
  return (hash & 0x7fffffff) || 1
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
  if (Capacitor.isNativePlatform()) {
    const id = getNativeNotificationId(session.id)
    let cancelled = false

    void (async () => {
      const permission = await LocalNotifications.checkPermissions()
      if (cancelled || permission.display !== 'granted') return

      const reminderAt = session.endsAt - EXPIRY_REMINDER_MINUTES * 60 * 1000
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title: 'Phiên đỗ sắp hết hạn',
            body: `${vehicle.plate} còn 30 phút tại ${session.spot.name}.`,
            schedule: {
              at: new Date(Math.max(Date.now() + 1000, reminderAt)),
              allowWhileIdle: true,
            },
            extra: { url: '/?view=active', sessionId: session.id },
          },
        ],
      })
    })()

    return () => {
      cancelled = true
      void LocalNotifications.cancel({ notifications: [{ id }] })
    }
  }

  if (getNotificationAvailability() !== 'granted') return () => undefined

  const receiptKey = `${REMINDER_PREFIX}${session.id}`
  if (localStorage.getItem(receiptKey)) return () => undefined

  const delay = getExpiryReminderDelay(session.endsAt)
  const timeout = window.setTimeout(() => {
    if (Date.now() >= session.endsAt || localStorage.getItem(receiptKey)) return
    localStorage.setItem(receiptKey, new Date().toISOString())
    void showNotification('Phiên đỗ sắp hết hạn', {
      body: `${vehicle.plate} còn ${formatCountdown(session.endsAt)} tại ${session.spot.name}.`,
      icon: APP_ICON_URL,
      badge: APP_ICON_URL,
      tag: `hanpark-${session.id}`,
      data: { url: getActiveParkingUrl() },
    })
  }, delay)

  return () => window.clearTimeout(timeout)
}

export function clearNotificationReceipts() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith(REMINDER_PREFIX))
    .forEach((key) => localStorage.removeItem(key))
}
