import { ArrowRight, CarFront, ChevronLeft, ChevronRight, Info, Mouse, MousePointer2, Rotate3d } from 'lucide-react'
import { districts } from '../city/plan'
import { count } from './identity'

type Props = {
  index: number; preview: boolean; explore: () => void; drive: () => void; change: (step: number) => void
  support: () => void; map: () => void; panorama: () => void; unsupported: boolean; aerial: () => void
}

export function Selection({ index, preview, change, explore, drive, support, map, panorama, unsupported, aerial }: Props) {
  const d = districts[index]
  return <>
    <section className={`selection ${preview ? 'guide-selection' : ''}`} aria-label="Chọn khu vực">
      <div key={index} className="place-title" aria-live="polite">
        <div className="eyebrow"><span className="gold-stroke" />Khu {count(index + 1)} <em>/ 07</em></div>
        <h1 className={index === 3 ? 'long-name' : ''}>{d.name}</h1>
        {preview && <p>{d.guide}</p>}
      </div>
      <div className="selection-actions flex items-center">
        {preview ? (
          <button className="primary" onClick={panorama}><Rotate3d size={19} />Tham quan 360°</button>
        ) : (
          <>
            <button className="primary" onClick={explore}>Khám phá khu vực <ArrowRight size={20} /></button>
            {!unsupported && (
              <button className="drive-launch glass-pill" onClick={drive} title="Vào thành phố 3D bằng xe thể thao">
                <CarFront size={19} /><span>Lái xe</span>
              </button>
            )}
          </>
        )}
        <button className="round" aria-label="Khu vực trước" title="Khu vực trước" onClick={() => change(-1)}><ChevronLeft /></button>
        <button className="round" aria-label="Khu vực tiếp theo" title="Khu vực tiếp theo" onClick={() => change(1)}><ChevronRight /></button>
      </div>
    </section>
    {!preview && <div className="atlas-tools flex flex-col items-center">
      <div className="keyboard-hints">
        <span><MousePointer2 size={15} /> Kéo để di chuyển bản đồ</span><span><Mouse size={17} />Cuộn để phóng to/thu nhỏ</span><button onClick={map}><kbd>M</kbd> Bản đồ thành phố</button>
      </div>
      {unsupported && <button onClick={support} className="compact-status"><Info size={13} /> WebGPU không khả dụng &middot; Xem trước bản đồ</button>}
    </div>}
    {preview && <div className="preview-note">
      {unsupported ? <button onClick={support}><Info size={16} /> WebGPU không khả dụng &middot; Bản xem trước minh họa</button>
        : <button onClick={aerial}>Vào chế độ 3D <ArrowRight size={16} /></button>}
    </div>}
  </>
}
