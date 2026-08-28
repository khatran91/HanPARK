import type { ParkingSpot } from '../types'

export const DEMO_SPOTS: ParkingSpot[] = [
  {
    id: 'spot-1024',
    code: '1024',
    name: 'Ô đỗ 24 · Lý Thường Kiệt',
    address: '54 Lý Thường Kiệt',
    district: 'Hoàn Kiếm, Hà Nội',
    ratePerHour: 50_000,
    maxHours: 2,
    status: 'active',
  },
  {
    id: 'spot-2208',
    code: '2208',
    name: 'Ô đỗ 08 · Tràng Tiền',
    address: '18 Tràng Tiền',
    district: 'Hoàn Kiếm, Hà Nội',
    ratePerHour: 50_000,
    maxHours: 2,
    status: 'active',
  },
  {
    id: 'spot-3106',
    code: '3106',
    name: 'Ô đỗ 06 · Nguyễn Du',
    address: '72 Nguyễn Du',
    district: 'Hai Bà Trưng, Hà Nội',
    ratePerHour: 50_000,
    maxHours: 2,
    status: 'active',
  },
  {
    id: 'spot-9900',
    code: '9900',
    name: 'Ô đỗ đang bảo trì',
    address: 'Khu vực thử nghiệm',
    district: 'Hà Nội',
    ratePerHour: 50_000,
    maxHours: 2,
    status: 'inactive',
  },
]
