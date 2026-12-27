// One unit is a metre. +X is east, -Z north. Headings increase clockwise.
export type Point = [number, number]
export type Pose = [number, number, number]
export type Stop = { name: string; pose: Pose }
export type District = {
  name: string
  short: string
  accent: string
  area: number
  key: string
  pin: Point
  dayPin: Point
  center: Point
  places: Stop[]
  guide: string
}
export type Period = 'day' | 'dusk' | 'night'
export type CameraMode = 'Third person' | 'First person' | 'Aerial'
export type Quality = 'Eco' | 'Balanced' | 'High'
export type Settings = { period: Period; quality: Quality; shadows: boolean; bloom: boolean; sensitivity: number }
export const TAU = Math.PI * 2
export const railRadius = 222
export const railHeight = 11.2
export const envelope = { halfWidth: 520, halfDepth: 455 }
export const stadiums: [Point, Point] = [[0, -19], [257, -289]]
export const polar = (a: number, radius: number): Point => [Math.sin(a) * radius, -Math.cos(a) * radius]
export const heading = (x: number, z: number) => Math.atan2(x, -z)
export const fraction = (x: number) => x - Math.floor(x)
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export const wrap = (angle: number) => fraction(angle / TAU + .5) * TAU - Math.PI
export const shore = (x: number) => 432 - 131 * Math.exp(-(((x - 108) / 161) ** 2)) + 8 * Math.sin(x / 83)
export const piers = [-7, 64, 176, 245].map(x => ({ x, start: shore(x) - 3, length: x === 64 || x === 176 ? 73 : 60 }))

// The ha figures are program targets, not areas measured from the artwork.
// Atlas anchors are percentages on two different illustrations, not world positions.
export const districts: District[] = [
  {
    name: 'Khu Trung tâm', short: 'Trung tâm', key: 'central', accent: '#ffcf66', area: 13.5,
    center: [0, 0], pin: [49.1, 24], dayPin: [49, 17],
    places: [
      { name: 'Quảng trường Trung tâm', pose: [0, 144, 0] },
      { name: 'Thang máy Central Tower & Grand Mall', pose: [0, 55, 0] },
      { name: 'Đại lộ Thương mại', pose: [-23, 165, -.18] },
      { name: 'HBTV Headquarters', pose: [-149, 22, 0] },
      { name: 'Trung tâm Đổi mới sáng tạo', pose: [64, -125, 0] },
    ],
    guide: 'Đi theo đài phun nước đến Grand Mall. Thang máy trung tâm sẽ đưa bạn lên sân bóng trên đỉnh HBTV Central Tower.',
  },
  {
    name: 'Khu Thể thao', short: 'Thể thao', key: 'sports', accent: '#63b6ff', area: 12.5,
    center: [307, -270], pin: [70.5, 31], dayPin: [71.3, 31],
    places: [
      { name: 'HBTV Stadium', pose: [246, -155, .06] },
      { name: 'Cổng phía Nam sân vận động', pose: [257, -204, 0] },
      { name: 'Học viện Bóng đá', pose: [399, -257, 1.58] },
      { name: 'Quảng trường Cổ động viên & Khu Bóng đá', pose: [208, -161, 0] },
      { name: 'Nhà thi đấu Thể thao trong nhà', pose: [333, -127, 0] },
    ],
    guide: 'Đi qua quảng trường cổ động viên đến cổng phía Nam của HBTV Stadium, hoặc thử sút bóng tại khu bóng đá ở phía Tây lối vào.',
  },
  {
    name: 'Khu Nghỉ dưỡng & Khách sạn', short: 'Nghỉ dưỡng', key: 'hospitality', accent: '#ffa85d', area: 8.5,
    center: [340, 0], pin: [82.2, 48.2], dayPin: [80.4, 48],
    places: [
      { name: 'HBTV Grand Hotel', pose: [326, 66, 0] },
      { name: 'Thang máy hồ bơi sân thượng', pose: [326, 25, 0] },
      { name: 'Khu Căn hộ VIP', pose: [439, -21, 0] },
      { name: 'Spa & Chăm sóc sức khỏe', pose: [441, 80, 0] },
      { name: 'Trung tâm Sự kiện', pose: [271, -47, 0] },
    ],
    guide: 'Dạo qua những khu vườn nghỉ dưỡng, sau đó đi thang máy của Grand Hotel lên hồ bơi vô cực trên sân thượng và các chòi nghỉ riêng.',
  },
  {
    name: 'Khu Vui chơi & Phong cách sống', short: 'Vui chơi', key: 'leisure', accent: '#ff79ca', area: 14.5,
    center: [286, 246], pin: [77, 73.5], dayPin: [75.2, 69],
    places: [
      { name: 'Bến du thuyền', pose: [118, 296, 2.95] },
      { name: 'Công viên Trung tâm & Vườn Lễ hội', pose: [234, 250, .08] },
      { name: 'Phố Mua sắm', pose: [180, 266, -1.67] },
      { name: 'Hồ bơi sân thượng & DJ tại HBTV Sky Club', pose: [385, 320, 0] },
      { name: 'Hộp đêm & DJ', pose: [326, 320, 0] },
      { name: 'Phòng nhạc sống', pose: [444, 320, 0] },
      { name: 'CLB người lớn & Spa riêng tư', pose: [408, 370, 0] },
      { name: 'Câu lạc bộ Bến du thuyền', pose: [213, 318, -.58] },
    ],
    guide: 'Khám phá phố đi bộ ven biển, sau đó đi về phía Đông đến HBTV Sky Club để trải nghiệm hồ bơi vô cực và sân hiên DJ trên tầng thượng. Khu phố nightlife có hộp đêm, lounge nhạc sống, câu lạc bộ dành cho người lớn và spa riêng tư.',
  },
  {
    name: 'Khu Tài năng', short: 'Tài năng', key: 'talent', accent: '#4fe2c6', area: 8.5,
    center: [-283, 253], pin: [19.8, 69], dayPin: [20.7, 69],
    places: [
      { name: 'Khu Cổ động viên', pose: [-92, 336, 0] },
      { name: 'Cổng Khu Tài năng', pose: [-361, 364, 0] },
      { name: 'Các Studio Sản xuất', pose: [-199, 309, 0] },
    ],
    guide: 'Tham quan phố bán vật phẩm và sân khấu sự kiện tại Khu C mở cửa cho công chúng. Khu B dành cho nhân sự sản xuất và Khu A được giới hạn cho cư dân.',
  },
  {
    name: 'Khu Giải trí', short: 'Giải trí', key: 'entertainment', accent: '#cb94ff', area: 9.5,
    center: [-345, 0], pin: [17, 49], dayPin: [18.2, 50],
    places: [
      { name: 'HBTV Concert Hall', pose: [-334, 89, 0] },
      { name: 'HBTV Museum', pose: [-276, -20, 0] },
      { name: 'Đấu trường Thể thao điện tử', pose: [-428, -8, 0] },
      { name: 'Trung tâm Hội nghị', pose: [-435, 107, 0] },
    ],
    guide: 'Khám phá kiến trúc mái vòm của Concert Hall, sau đó đi về phía Đông Bắc đến khu trưng bày của bảo tàng để xem tư liệu lưu trữ và các bộ sưu tập cúp HBTV.',
  },
  {
    name: 'Khu Truyền thông', short: 'Truyền thông', key: 'media', accent: '#64d9ff', area: 10.5,
    center: [-303, -272], pin: [28, 26], dayPin: [27.3, 28],
    places: [
      { name: 'HBTV Studio Center', pose: [-310, -213, 0] },
      { name: 'Trụ sở Phát sóng', pose: [-187, -298, 0] },
      { name: 'Nhà máy Sản xuất Cúp', pose: [-437, -213, 0] },
      { name: 'Quảng trường Truyền thông & Phòng trưng bày', pose: [-280, -140, 0] },
    ],
    guide: 'Hãy tìm các chảo vệ tinh trên mái Studio Center. Đi theo lối dạo phòng trưng bày từ quảng trường truyền thông về phía các tháp phát sóng.',
  },
]

export const stationStep = TAU / districts.length
export const stations = districts.map(({ short }, i) => {
  const angle = stationStep * i
  const [x, z] = polar(angle, railRadius + 25)
  return { name: `Ga ${short}`, angle, at: polar(angle, railRadius), pose: [x, z, angle + Math.PI] as Pose }
})

export function districtAt(x: number, z: number) {
  if (Math.hypot(x, z) < railRadius + 4 || (z < -135 && Math.abs(x) < 120)) return 0
  if (z < -115) return x > 0 ? 1 : 6
  if (z > 127) return x > 0 ? 3 : 4
  return x > 0 ? 2 : 5
}

export type Road = { line: Point[]; width: number; closed: boolean }
const straight = (a: Point, b: Point, width = 11): Road => ({ line: [a, b], width, closed: false })
const circle = Array.from({ length: 160 }, (_, i) => polar(i / 160 * TAU, railRadius))
const outer: Point[] = [[-493, -367], [-487, -391], [-474, -409], [-454, -421], [-430, -425], [430, -425], [454, -421], [474, -409], [487, -391], [493, -367]]
outer.push([493, 339], [486, 357], [468, 376], [454, 384])
for (let x = 440; x >= -440; x -= 8) outer.push([x, shore(x) - 34])
outer.push([-462, 391], [-480, 381], [-490, 360], [-493, 341])
export const roads: Road[] = [
  { line: circle, width: 16, closed: true }, { line: outer, width: 13, closed: true },
  straight([0, -425], [0, -109]), straight([0, 222], [0, shore(0) - 34]),
  straight([-193, -109], [193, -109]), straight([-222, 109], [-106, 109], 8),
  straight([106, 109], [222, 109], 8),
]
for (const sign of [-1, 1]) {
  roads.push(
    straight([106 * sign, -194], [106 * sign, 194], 10),
    straight([120 * sign, -425], [120 * sign, -187]),
    straight([190 * sign, -115], [493 * sign, -115], 14),
    straight([182 * sign, 127], [493 * sign, 127], 14),
    straight([387 * sign, -425], [387 * sign, 127], 9),
  )
}
roads.push(straight([-493, -208], [-190, -208], 9), straight([-387, 127], [-387, 162], 8),
  straight([-262, 127], [-262, shore(-262) - 34], 10), straight([-142, 176], [-142, shore(-142) - 34], 9),
  straight([307, 127], [307, shore(307) - 34], 10), straight([493, 250], [307, 250], 9))

export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}