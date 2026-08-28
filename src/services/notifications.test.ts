import { describe, expect, it } from 'vitest'
import { getExpiryReminderDelay, getNativeNotificationId } from './notifications'

describe('expiry reminders', () => {
  it('schedules a 30-minute warning for longer sessions', () => {
    const now = 1_000_000
    const endsAt = now + 75 * 60 * 1000
    expect(getExpiryReminderDelay(endsAt, now)).toBe(45 * 60 * 1000)
  })

  it('shows the reminder immediately when a session is 30 minutes or shorter', () => {
    const now = 1_000_000
    const endsAt = now + 15 * 60 * 1000
    expect(getExpiryReminderDelay(endsAt, now)).toBe(0)
  })

  it('creates a stable positive 32-bit identifier for native reminders', () => {
    const id = getNativeNotificationId('session-example-123')
    expect(id).toBe(getNativeNotificationId('session-example-123'))
    expect(id).toBeGreaterThan(0)
    expect(id).toBeLessThanOrEqual(2_147_483_647)
  })
})
