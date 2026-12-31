import { useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, CircleHelp, Cpu, Gamepad2, Layers3, Lock, Monitor, RotateCw, SlidersHorizontal, X } from 'lucide-react'
import { exhibitions } from '../city/entertainment'
import { districts, type Period, type Quality, type Settings } from '../city/plan'
import type { Entrance } from '../city/spatial'
import type { Frame } from '../sim/game'
import { revision, type Capability } from '../render/gpu'
import { count, periods } from './identity'

export type Sheet = 'settings' | 'help' | 'map' | 'metro' | 'compatibility' | 'exhibit' | 'door' | 'time'
type Close = { close: () => void }
type Config = { config: Settings; set: (patch: Partial<Settings>) => void }

function Dialog({ title, children, close, icon, className = '' }: Close & { title: string; icon?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`dialog ${className}`} role="dialog" aria-label={title} aria-modal="true">
    <div className="panel-top"><h2>{icon}{title}</h2><button className="close" onClick={close} aria-label="Đóng"><X size={20}/></button></div>
    <div className="panel-content panel-scroll">{children}</div>
  </section>
}

const keys = [
  ['Đi bộ / Lái xe', 'W A S D'], ['Quan sát / Xoay camera', 'Kéo chuột'], ['Chạy nhanh / Tăng tốc Sport+', 'Shift'], ['Nhảy / Phanh tay drift', 'Space'],
  ['Gọi xe và lái', 'V'], ['Vào xe / Xuống xe', 'E / F'], ['Đổi xe / Đổi màu sơn', 'X / P'], ['Radio / Đèn pha / Còi', 'R / L / G'],
  ['Tương tác / Lên tàu điện', 'E'], ['Bám đuổi / Buồng lái / Trên không', 'C'], ['Bản đồ & di chuyển', 'M'], ['Thời gian / Chẩn đoán', 'T / F3'],
]
export function HelpPanel({ close }: Close) {
  return <Dialog title="Điều khiển" close={close} icon={<Gamepad2/>}>
    <p className="pc-only">Khám phá thành phố bằng cách đi bộ hoặc lái xe. Đến gần xe thể thao hoặc SUV đang đỗ và nhấn <b>E</b> / <b>F</b>, hoặc nhấn <b>V</b> ở bất kỳ đâu để gọi xe.</p>
    <div className="key-table">{keys.map(([key,action]) => <div key={key}><span>{key}</span><kbd>{action}</kbd></div>)}</div>
    <p className="pc-only">Khi đang lái xe, nhấn <b>C</b> để chuyển giữa góc nhìn bám đuổi, buồng lái và trên không; giữ <b>Space</b> khi đánh lái để trượt (drift).</p>
    <p className="touch-instructions">Trên màn hình cảm ứng, dùng cần điều khiển bên trái để đi hoặc lái xe, kéo màn hình để quan sát xung quanh, và chạm vào nút hiện ra để tương tác.</p>
  </Dialog>
}

export function TimePanel({ config, set, close }: Config & Close) {
  return <div className="small-pop time-pop" role="dialog" aria-label="Thời gian trong ngày">
    {(Object.keys(periods) as Period[]).map(key => {
      const { name, icon: Icon, time } = periods[key]
      return <button key={key} aria-pressed={config.period === key} onClick={() => { set({ period: key }); close() }}>
        <Icon size={18}/> <span className="grow text-left">{name}</span><small>{time}</small>
      </button>
    })}
  </div>
}

export function Switch({ label, value, change, disabled }: { label: string; value: boolean; change: () => void; disabled?: boolean }) {
  return <button role="switch" className="setting" aria-checked={!disabled && value} onClick={change} disabled={disabled}>
    <span>{label}</span><span className="switch"><span/></span>
  </button>
}

export function SettingsPanel({ config, set, close, diagnostics, available, compatibility, controls }: Close & Config & {diagnostics: () => void; available: boolean; compatibility: () => void; controls: () => void}) {
  return <Dialog title="Cài đặt" icon={<SlidersHorizontal/>} close={close}>
    <h4>Đồ họa 3D</h4>
    <div className="segments quality">{(['Eco','Balanced','High'] as Quality[]).map(q =>
      <button key={q} aria-pressed={config.quality === q} onClick={() => set({ quality: q })}>{q === 'Eco' ? 'Tiết kiệm' : q === 'Balanced' ? 'Cân bằng' : 'Cao'}{config.quality === q && <Check size={15}/>}</button>)}</div>
    <Switch label="Đổ bóng thời gian thực" value={config.shadows} disabled={config.quality === 'Eco'} change={() => set({ shadows: !config.shadows })}/>
    <Switch label="Hiệu ứng phát sáng" value={config.bloom} disabled={config.quality === 'Eco'} change={() => set({ bloom: !config.bloom })}/>
    <label className="setting">Độ nhạy quan sát <input type="range" min="0.25" max="2.5" step="0.05" value={config.sensitivity} onChange={e => set({ sensitivity: +e.target.value })}/></label>
    <h4>Hệ thống</h4>
    <button className="setting" onClick={controls}><span><Gamepad2 size={17}/> Điều khiển</span><ChevronRight size={15}/></button>
    <button className="setting" onClick={compatibility}><span><Monitor size={17}/> Hỗ trợ WebGPU</span><small>{available ? 'Đã nhận diện bộ xử lý đồ họa' : 'Không khả dụng'} <ChevronRight size={15}/></small></button>
    <button className="setting" onClick={diagnostics}><span><Cpu size={17}/> Bảng dành cho nhà phát triển</span><kbd>F3</kbd></button>
  </Dialog>
}

export function CompatibilityPanel({ close, status, retry, checking }: Close & { status: Capability | null; retry: () => void; checking: boolean }) {
  return <Dialog title="Hỗ trợ WebGPU" close={close} icon={<CircleHelp/>}>
    <h3>{status?.available ? 'Đã nhận diện bộ xử lý đồ họa' : 'WebGPU không khả dụng'}</h3>
    <p>{status?.reason || status?.gpu || 'Đang kiểm tra khả năng hỗ trợ của trình duyệt...'}</p>
    <p>Thành phố 3D trực tiếp yêu cầu WebGPU. Hình toàn cảnh và minh họa các khu vực chỉ dùng để xem trước bản đồ. Chế độ tham quan 360° sử dụng ảnh tĩnh chụp từ cảnh WebGPU, không phải kết xuất trực tiếp. Không có chế độ dự phòng WebGL.</p>
    <button className="primary" onClick={retry} disabled={checking}><RotateCw size={17}/> {checking ? 'Đang kiểm tra...' : 'Kiểm tra lại'}</button>
  </Dialog>
}

export function Exhibition({ item, close }: Close & { item?: Entrance }) {
  const [i, set] = useState(Math.max(0, exhibitions.findIndex(([title]) => title === item?.title)))
  const [title, caption, text] = exhibitions[i]
  return <Dialog title="HBTV Museum" close={close} icon={<Layers3/>} className="museum-panel">
    <div className="exhibit-art" role="img" aria-label={`Minh họa: ${caption}`} style={{ backgroundPosition: `${i%3 * 50}% ${i < 3 ? 0 : 100}%` }} />
    <div className="exhibit-controls">
      <span className="eyebrow">Hiện vật {count(i+1)} / 06</span>
      <button className="close" aria-label="Hiện vật trước" onClick={() => set((i+5)%6)}><ChevronLeft size={17}/></button>
      <button className="close" aria-label="Hiện vật tiếp theo" onClick={() => set((i+1)%6)}><ChevronRight size={17}/></button>
    </div>
    <h3>{title}</h3><p>{text}</p>
    <small>Hình ảnh tái dựng minh họa, không phải ảnh lưu trữ gốc.</small>
  </Dialog>
}

export function EntranceInfo({ item, close }: Close & { item: Entrance }) {
  return <Dialog title={item.title} close={close} icon={<Lock/>}>
    <p>{item.text ?? 'Lối vào này hiện đóng cửa với khách tham quan. Các lối đi công cộng và quảng trường xung quanh vẫn mở.'}</p>
    <button className="primary" onClick={close}>Tiếp tục khám phá</button>
  </Dialog>
}

export function DebugPanel({ close, frame, status, selected }: Close & { frame?: Frame; status: Capability | null; selected: number }) {
  const at = frame ? `${frame.x.toFixed(1)}, ${frame.y.toFixed(1)}, ${frame.z.toFixed(1)}` : 'Chưa xuất hiện'
  const list: [string, string | number | undefined][] = [
    ['Three.js', `r${revision}`], ['Bộ kết xuất', frame?.renderer ?? 'Xem trước bản đồ'], ['Nền tảng', frame?.backend ?? 'Chưa hoạt động'],
    ['WebGPU', status?.available ? 'Khả dụng' : status ? 'Không khả dụng' : 'Đang kiểm tra'], ['Bộ xử lý đồ họa', status?.gpu],
    ['FPS', frame?.fps.toFixed(1)], ['Thời gian khung hình', frame && `${frame.ms.toFixed(1)} ms`],
    ['Lệnh vẽ', frame?.calls], ['Tam giác', frame?.triangles.toLocaleString()], ['Đối tượng cảnh', frame?.objects.toLocaleString()], ['Thành phần tĩnh', frame?.instances.toLocaleString()],
    ['Người chơi (m)', at], ['Khu vực', districts[frame?.district ?? selected].short], ['Góc nhìn', frame?.mode === 'Third person' ? 'Góc nhìn thứ ba' : frame?.mode === 'First person' ? 'Góc nhìn thứ nhất' : frame?.mode === 'Aerial' ? 'Góc nhìn trên cao' : 'Minh họa'],
    ['Phương tiện', frame?.car ? `${frame.car.model} (${frame.car.kmh} km/h)` : 'Đi bộ'], ['Tàu điện trên cao', frame?.metro ?? 'Chưa hoạt động'],
  ]
  return <aside className="diagnostics panel-scroll" aria-label="Thông tin chẩn đoán">
    <div className="flex items-center justify-between"><b>BẢNG NHÀ PHÁT TRIỂN</b><button onClick={close} aria-label="Đóng bảng nhà phát triển"><X size={16}/></button></div>
    <dl>{list.map(([name,value]) => <div key={name}><dt>{name}</dt><dd>{value ?? '-'}</dd></div>)}</dl>
  </aside>
}