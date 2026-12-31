import { ComponentProps, Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { CATEGORIES, CategoryId, CharacterCustomization, COLOR_IDS, COLORS, DEFAULT_CUSTOMIZATION } from './characterConfig';
import { CustomAvatar } from './CustomAvatar';
import './customizer.css';

interface Props {
  value: CharacterCustomization;
  onChange: (next: CharacterCustomization) => void;
  onClose?: () => void;
  /** pass the same renderer factory as your game Canvas (e.g. your WebGPURenderer setup) */
  gl?: ComponentProps<typeof Canvas>['gl'];
}

export function CharacterCustomizer({ value, onChange, onClose, gl }: Props) {
  const [tab, setTab] = useState<CategoryId>('upper');
  const category = CATEGORIES.find((c) => c.id === tab)!;
  return (
    <div className="cc" role="dialog" aria-label="Customize character">
      <div className="cc-preview">
        <Canvas gl={gl} camera={{ position: [0, 1.15, 3.6], fov: 32 }}>
          <hemisphereLight args={['#ffffff', '#59606b', 2]} />
          <directionalLight position={[2, 3, 3]} intensity={2} />
          <directionalLight position={[-3, 2, -2]} intensity={0.8} />
          <Suspense fallback={null}><CustomAvatar customization={value} /></Suspense>
          <OrbitControls target={[0, 0.98, 0]} enablePan={false} minDistance={1.2} maxDistance={5} />
        </Canvas>
      </div>
      <div className="cc-panel">
        <div className="cc-tabs">
          {CATEGORIES.map((c) => (
            <button key={c.id} aria-pressed={c.id === tab} onClick={() => setTab(c.id)}>{c.label}</button>
          ))}
        </div>
        <div className="cc-variants">
          {category.variants.map((v, i) => (
            <button key={v.id} aria-pressed={value[category.id] === i} onClick={() => onChange({ ...value, [category.id]: i })}>{v.label}</button>
          ))}
        </div>
        <div className="cc-colors">
          {COLOR_IDS.map((id) => (
            <button key={id} className="cc-swatch" style={{ background: COLORS[id].hex }} title={COLORS[id].label}
              aria-label={`${category.label} colour: ${COLORS[id].label}`} aria-pressed={value[category.colorKey] === id}
              onClick={() => onChange({ ...value, [category.colorKey]: id })} />
          ))}
        </div>
        <div className="cc-actions">
          <button onClick={() => onChange({ ...DEFAULT_CUSTOMIZATION })}>Reset look</button>
          {onClose && <button onClick={onClose}>Done</button>}
        </div>
      </div>
    </div>
  );
}
