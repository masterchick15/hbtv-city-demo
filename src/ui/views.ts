import type { Period } from '../city/plan'

export type Photo = {
  id: string; district: number; title: string; camera: [number, number, number]; yaw: number; pitch: number; period: Period
}

// Fixed viewpoints for the optional still panorama viewer. The face order is
// north, east, south, west, zenith, nadir in each camera's local coordinate frame.
export const photos: Photo[] = [
  { id: 'fountain', district: 0, title: 'Quảng trường Trung tâm', camera: [-2.2, 3.42, 134], yaw: .053, pitch: .18, period: 'dusk' },
  { id: 'crown', district: 0, title: 'Sân vận động trên sân thượng', camera: [15, 199, 21], yaw: -.3, pitch: -.31, period: 'day' },
  { id: 'overview', district: 0, title: 'Toàn cảnh từ trên cao', camera: [24, 499, 631], yaw: -.04, pitch: -.67, period: 'dusk' },
  { id: 'train', district: 0, title: 'Tuyến vòng tròn', camera: [-12, 17.4, -207], yaw: .52, pitch: -.24, period: 'dusk' },
  { id: 'gates', district: 1, title: 'Sân trước sân vận động', camera: [246, 3.2, -143], yaw: .11, pitch: .17, period: 'dusk' },
  { id: 'pitch', district: 1, title: 'HBTV Stadium', camera: [284, 16, -230], yaw: -.38, pitch: -.12, period: 'day' },
  { id: 'pool', district: 2, title: 'Sân hiên Grand Hotel', camera: [355, 85.7, 11.7], yaw: -1.36, pitch: -.06, period: 'dusk' },
  { id: 'gardens', district: 2, title: 'Vườn nghỉ dưỡng', camera: [315, 4.2, 99], yaw: .09, pitch: .22, period: 'day' },
  { id: 'yachts', district: 3, title: 'Bến du thuyền', camera: [177, 6.2, 356], yaw: -1.15, pitch: -.07, period: 'dusk' },
  { id: 'nightlife', district: 3, title: 'Khu Nightlife HBTV', camera: [385, 4.2, 374], yaw: 0, pitch: .13, period: 'night' },
  { id: 'campus', district: 4, title: 'Khuôn viên Tài năng', camera: [-325, 25, 369], yaw: -.35, pitch: -.18, period: 'dusk' },
  { id: 'fans', district: 4, title: 'Khu Cổ động viên', camera: [-102, 3, 321], yaw: .42, pitch: .06, period: 'day' },
  { id: 'concert', district: 5, title: 'HBTV Concert Hall', camera: [-339, 4, 100], yaw: .04, pitch: .19, period: 'dusk' },
  { id: 'archive', district: 5, title: 'HBTV Museum', camera: [-274, 3, -11], yaw: -.04, pitch: .18, period: 'dusk' },
  { id: 'broadcast', district: 6, title: 'HBTV Studio Center', camera: [-290, 17, -199], yaw: -.24, pitch: .07, period: 'day' },
  { id: 'network', district: 6, title: 'Trụ sở Phát sóng', camera: [-233, 33, -292], yaw: .26, pitch: .15, period: 'dusk' },
]