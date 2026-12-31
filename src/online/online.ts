/** Multiplayer: character screen, network, other players, name tags and chat. */
import * as T from 'three/webgpu'
import { WebGPURenderer } from 'three/webgpu'
import type { City } from '../city/geometry'
import { Avatar } from '../sim/avatar'
import type { Explorer } from '../sim/explorer'
import { touch } from '../utils/touch'
import { CATEGORY_OPTIONS, COLOR_HEX, COLOR_NAMES, DEFAULT_LOOK, normalizeLook, type Look } from './looks'

type Remote = { avatar: Avatar; tag: Tag; pos: T.Vector3; goal: T.Vector3; yaw: number; hidden: boolean }
type Tag = ReturnType<typeof nameTag>

function nameTag(scene: T.Scene, name: string) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 160
  const g = canvas.getContext('2d')!, texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, alphaTest: 0.05 }))
  sprite.scale.set(3.2, 1, 1); scene.add(sprite)
  let timer = 0
  const draw = (bubble = '') => {
    g.clearRect(0, 0, 512, 160); g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = '#000'; g.fillStyle = '#fff'
    for (const [text, y, size] of [[bubble.slice(0, 40), 55, 34], [name, 120, 48]] as const) {
      g.font = `700 ${size}px system-ui, sans-serif`; g.strokeText(text, 256, y, 500); g.fillText(text, 256, y, 500)
    }
    texture.needsUpdate = true
  }
  draw()
  return {
    sprite,
    say(text: string) { draw(text); clearTimeout(timer); timer = window.setTimeout(draw, 6000) },
    remove() { clearTimeout(timer); scene.remove(sprite); texture.dispose(); sprite.material.dispose() },
  }
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text = '') => {
  const node = document.createElement(tag); node.style.cssText = css; node.textContent = text
  return node
}
const field = 'width:100%;box-sizing:border-box;margin:4px 0 10px;padding:8px;border-radius:8px;border:1px solid #556;background:#1a2030;color:#fff'

export function createOnline(city: City, player: Explorer, device: GPUDevice) {
  const remotes = new Map<number, Remote>()
  let ws: WebSocket | undefined, me: { id: number; tag: Tag } | undefined, sendTimer = 0, disposed = false
  // Same address as the page, so one project and one port serve both.
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`

  // ----- chat box -----
  const chat = el('div', 'position:fixed;left:16px;bottom:190px;width:300px;z-index:60;display:none;font:13px system-ui;color:#fff')
  const log = el('div', 'max-height:160px;overflow:auto;background:#0008;border-radius:8px;padding:6px')
  const input = el('input', field); input.placeholder = 'Nhập tin nhắn...'; input.maxLength = 120
  chat.append(log, input)
  // Phones: the chat stays closed until the round button is tapped.
  const compact = touch || matchMedia('(max-width: 650px)').matches
  const toggle = el('button', '', '💬'); toggle.className = 'chat-toggle'; toggle.type = 'button'
  toggle.setAttribute('aria-label', 'Mở trò chuyện'); toggle.hidden = true
  const send = () => {
    if (!input.value.trim() || ws?.readyState !== 1) return
    ws.send(JSON.stringify({ t: 'chat', text: input.value })); input.value = ''
  }
  // Keep the open panel above the on-screen keyboard.
  const viewport = window.visualViewport
  const lift = () => { if (compact && viewport) chat.style.setProperty('--keyboard', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`) }
  viewport?.addEventListener('resize', lift); viewport?.addEventListener('scroll', lift)
  const openChat = (open: boolean) => {
    chat.style.display = open ? '' : 'none'; toggle.hidden = open
    if (open) { toggle.classList.remove('unread'); log.scrollTop = log.scrollHeight; lift(); input.focus() }
    else input.blur()
  }
  if (compact) {
    chat.removeAttribute('style'); chat.style.display = 'none'; chat.className = 'chat-sheet'
    log.removeAttribute('style'); log.className = 'chat-log'
    input.removeAttribute('style'); input.enterKeyHint = 'send'
    const action = (text: string, label: string, run: () => void) => {
      const b = el('button', '', text); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = run
      return b
    }
    const submit = action('➤', 'Gửi', () => { send(); input.focus() })
    submit.onpointerdown = e => e.preventDefault() // keep the keyboard open
    const row = el('div', ''); row.className = 'chat-row'
    row.append(input, submit, action('✕', 'Đóng trò chuyện', () => openChat(false)))
    chat.append(row)
    toggle.onclick = () => openChat(true)
  }
  const note = (text: string) => {
    log.append(el('div', '', text)); while (log.childElementCount > 40) log.firstChild!.remove(); log.scrollTop = log.scrollHeight
    if (compact && chat.style.display === 'none') toggle.classList.add('unread')
  }
  input.addEventListener('keydown', e => {
    e.stopPropagation() // typing must not move the character
    if (e.key === 'Enter') send()
    if (compact) { if (e.key === 'Escape') openChat(false) }
    else if (e.key === 'Enter' || e.key === 'Escape') input.blur()
  })

  // ----- character appearance screen -----
  const screen = el('div', 'position:fixed;inset:0;z-index:100;display:grid;place-items:center;background:linear-gradient(135deg,#070a12f2,#111827f2);font:14px system-ui;color:#fff;padding:18px;box-sizing:border-box;overflow:auto')
  const card = el('div', 'width:min(1040px,96vw);max-height:94vh;overflow:auto;background:linear-gradient(145deg,#171e2b,#0d121c);border:1px solid #ffffff24;border-radius:20px;padding:clamp(16px,3vw,30px);box-shadow:0 24px 90px #0009;box-sizing:border-box')
  const responsive = document.createElement('style'); responsive.textContent = '@media(max-width:680px){.hbtv-appearance-content{grid-template-columns:1fr!important}.hbtv-appearance-preview{min-height:150px!important}.hbtv-appearance-preview .hbtv-player-mark{font-size:48px!important}}'; document.head.append(responsive)
  const heading = el('div', 'display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap')
  const title = el('h2', 'margin:0;font-size:clamp(22px,3vw,32px);letter-spacing:.02em', 'Vào HBTV Media City')
  const subtitle = el('div', 'color:#aab6c8;margin-top:6px', 'Tùy chỉnh diện mạo nhân vật trước khi vào thành phố')
  const titleWrap = el('div', ''); titleWrap.append(title, subtitle); heading.append(titleWrap)
  const content = el('div', 'display:grid;grid-template-columns:minmax(220px,.8fr) minmax(300px,1.2fr);gap:24px;margin-top:22px'); content.className = 'hbtv-appearance-content'
  const preview = el('div', 'min-height:310px;border:1px solid #ffffff18;border-radius:16px;background:radial-gradient(ellipse at 50% 36%,#344154,#171e2a 65%);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:18px;box-sizing:border-box'); preview.className = 'hbtv-appearance-preview'
  const previewCanvas = document.createElement('canvas')
  previewCanvas.setAttribute('aria-label', 'Bản xem trước nhân vật 3D')
  previewCanvas.style.cssText = 'display:block;width:100%;height:285px;max-height:42vh;min-height:210px;outline:none'
  const previewTitle = el('strong', 'font-size:17px;margin-top:8px', 'Bản xem trước nhân vật')
  const previewNote = el('div', 'font-size:12px;color:#aab6c8;margin-top:7px;line-height:1.5', 'Thay đổi trang phục, kiểu tóc và màu sắc ở bên phải để xem kết quả ngay tại đây.')
  preview.append(previewCanvas, previewTitle, previewNote)
  const controls = el('div', 'min-width:0;display:flex;flex-direction:column;gap:13px')
  const nameLabel = el('label', 'display:block;color:#d5dce7;font-weight:600', 'Tên người chơi')
  const name = el('input', 'width:100%;box-sizing:border-box;margin-top:7px;padding:11px 12px;border-radius:9px;border:1px solid #ffffff2c;background:#090e17;color:#fff;font:inherit;outline:none')
  name.placeholder = 'Tên của bạn'; name.maxLength = 16; name.autocomplete = 'nickname'
  name.addEventListener('keydown', e => e.stopPropagation()); nameLabel.append(name)
  const tabs = el('div', 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px')
  const variants = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px')
  const colorLabel = el('div', 'font-weight:650;color:#d5dce7;margin-top:2px', 'Màu sắc')
  const swatches = el('div', 'display:flex;gap:12px;flex-wrap:wrap')
  const help = el('div', 'font-size:11px;color:#93a1b5', 'Chọn kiểu dáng và màu sắc riêng cho từng phần. Mỗi mục có 6 lựa chọn.')
  controls.append(nameLabel, tabs, variants, colorLabel, swatches, help)
  content.append(preview, controls)
  const footer = el('div', 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:20px;padding-top:16px;border-top:1px solid #ffffff1c')
  const status = el('div', 'min-height:20px;color:#ffd36b;font-size:13px')
  const actions = el('div', 'display:flex;gap:9px;flex-wrap:wrap')
  const reset = el('button', 'padding:11px 15px;border-radius:9px;border:1px solid #ffffff30;background:#ffffff0d;color:#e7edf7;cursor:pointer;font:inherit', 'Đặt lại')
  const solo = el('button', 'padding:11px 15px;border-radius:9px;border:1px solid #ffffff30;background:#ffffff0d;color:#e7edf7;cursor:pointer;font:inherit;display:none', 'Chơi độc lập')
  const enter = el('button', 'padding:11px 19px;border-radius:9px;border:0;background:linear-gradient(135deg,#f5d48b,#c68d32);color:#17120a;font-weight:750;cursor:pointer;font:inherit', 'Vào HBTV Media City →')
  actions.append(reset, solo, enter); footer.append(status, actions); card.append(heading, content, footer); screen.append(card); document.body.append(screen, chat, toggle)

  let activeCategory: keyof typeof CATEGORY_OPTIONS = 'upper'
  let currentLook = normalizeLook(readSavedLook())
  let previewAvatar: Avatar | undefined
  let previewRenderer: WebGPURenderer | undefined
  let previewFloor: T.Mesh | undefined
  let previewFrame = 0
  let previewResize: ResizeObserver | undefined
  let previewStopped = false

  function stopPreview() {
    previewStopped = true
    cancelAnimationFrame(previewFrame)
    previewResize?.disconnect()
    previewAvatar?.remove(); previewAvatar = undefined
    if (previewFloor) {
      previewFloor.geometry.dispose()
      const material = previewFloor.material
      if (Array.isArray(material)) material.forEach(item => item.dispose())
      else material.dispose()
      previewFloor = undefined
    }
    previewRenderer?.dispose(); previewRenderer = undefined
  }

  async function startPreview() {
    try {
      const context = previewCanvas.getContext('webgpu')
      if (!context) throw new Error('WebGPU canvas context unavailable')
      const scene = new T.Scene()
      scene.background = new T.Color(0x202a39)
      scene.add(new T.HemisphereLight(0xe7f1ff, 0x252b38, 2.1))
      const keyLight = new T.DirectionalLight(0xffe4bd, 3.2)
      keyLight.position.set(-3, 5, -4); scene.add(keyLight)
      const fillLight = new T.DirectionalLight(0x9bcaff, 1.2)
      fillLight.position.set(3, 2, 3); scene.add(fillLight)
      const floor = new T.Mesh(new T.CircleGeometry(1.45, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x303b4c, roughness: .88 }))
      floor.position.y = .012; scene.add(floor); previewFloor = floor
      const camera = new T.PerspectiveCamera(30, 1, .1, 30)
      camera.position.set(0, 1.0, -5.2); camera.lookAt(0, .93, 0)
      previewRenderer = new WebGPURenderer({ canvas: previewCanvas, context, device, alpha: true, antialias: true, reversedDepthBuffer: true })
      await previewRenderer.init()
      if (previewStopped || !screen.isConnected) { previewRenderer.dispose(); previewRenderer = undefined; return }
      previewRenderer.setClearColor(0x000000, 0)
      previewAvatar = new Avatar({ scene, palette: city.palette } as City, currentLook)
      previewNote.textContent = 'Đang tải nhân vật 3D…'
      const modelLoaded = await previewAvatar.ready
      if (previewStopped || !screen.isConnected) return
      if (!modelLoaded) {
        const reason = previewAvatar.loadError?.message ?? 'Không tải được mô hình nhân vật.'
        throw new Error(`${reason} — kiểm tra tệp ${'/models/characters/male-character-modular.glb'}`)
      }
      // Frame the real imported model from its measured bounds instead of assuming
      // a fixed origin/height in the GLB. This prevents a valid model rendering off-screen.
      const modelBounds = new T.Box3().setFromObject(previewAvatar.root)
      const modelSize = modelBounds.getSize(new T.Vector3())
      const modelCenter = modelBounds.getCenter(new T.Vector3())
      const verticalFov = T.MathUtils.degToRad(camera.fov)
      const fitDistance = Math.max(3.1, (modelSize.y * .62) / Math.tan(verticalFov / 2))
      camera.position.set(modelCenter.x, modelCenter.y + modelSize.y * .035, modelCenter.z - fitDistance)
      camera.lookAt(modelCenter.x, modelCenter.y, modelCenter.z)
      previewNote.textContent = 'Mô hình 3D đã sẵn sàng. Các thay đổi bên phải sẽ hiển thị ngay tại đây.'
      const resize = () => {
        if (!previewRenderer) return
        const width = Math.max(1, previewCanvas.clientWidth)
        const height = Math.max(1, previewCanvas.clientHeight)
        previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
        previewRenderer.setSize(width, height, false)
        camera.aspect = width / height; camera.updateProjectionMatrix()
      }
      previewResize = new ResizeObserver(resize); previewResize.observe(previewCanvas); resize()
      let previousPreview = performance.now()
      const position = new T.Vector3()
      const draw = (now: number) => {
        if (previewStopped || !screen.isConnected || !previewRenderer) return
        const dt = Math.min(.05, Math.max(0, (now - previousPreview) / 1000)); previousPreview = now
        previewAvatar?.update(dt, position, 0, 0, 0, true)
        if (previewAvatar) previewAvatar.root.rotation.y = Math.sin(now * .00035) * .12
        previewRenderer.render(scene, camera)
        previewFrame = requestAnimationFrame(draw)
      }
      previewFrame = requestAnimationFrame(draw)
    } catch (error) {
      console.error('[HBTV character preview] WebGPU preview failed', error)
      previewNote.textContent = `Không thể hiển thị nhân vật 3D: ${error instanceof Error ? error.message : String(error)}. Hãy kiểm tra đường dẫn public/models/characters/male-character-modular.glb và Console trong trình duyệt.`
    }
  }
  void startPreview()
  function readSavedLook() { try { return JSON.parse(localStorage.getItem('hbtv.character.v1') || 'null') } catch { return null } }
  function persist() { try { localStorage.setItem('hbtv.character.v1', JSON.stringify(currentLook)) } catch { /* storage unavailable */ } }
  const categoryKeys = ['upper', 'lower', 'shoes', 'hairstyle'] as const
  const colorLabels: Record<(typeof COLOR_NAMES)[number], string> = {
    black: 'Đen', white: 'Trắng', red: 'Đỏ', blue: 'Xanh dương', yellow: 'Vàng', darkBrown: 'Nâu đậm',
  }
  const categoryLabels: Record<typeof categoryKeys[number], string> = { upper: 'Áo', lower: 'Quần', shoes: 'Giày', hairstyle: 'Tóc' }
  const colorKey: Record<typeof categoryKeys[number], keyof Look> = { upper: 'upperColor', lower: 'lowerColor', shoes: 'shoesColor', hairstyle: 'hairColor' }
  const buttonBase = 'padding:10px 9px;border-radius:8px;border:1px solid #ffffff16;background:#ffffff0d;color:#e8edf5;cursor:pointer;font:inherit;font-size:12px;min-height:39px'
  function renderCustomizer() {
    tabs.replaceChildren(); variants.replaceChildren(); swatches.replaceChildren()
    categoryKeys.forEach(key => {
      const b = el('button', `${buttonBase};${activeCategory === key ? 'border:1px solid #68c8ff;background:#24445a' : ''}`, categoryLabels[key])
      b.setAttribute('aria-pressed', String(activeCategory === key)); b.onclick = () => { activeCategory = key; renderCustomizer() }; tabs.append(b)
    })
    CATEGORY_OPTIONS[activeCategory].forEach((label, index) => {
      const b = el('button', `${buttonBase};text-align:left;padding-left:13px;${currentLook[activeCategory] === index ? 'border:1px solid #68c8ff;background:#24445a' : ''}`, `${String(index + 1).padStart(2, '0')}  ${label}`)
      b.setAttribute('aria-pressed', String(currentLook[activeCategory] === index))
      b.onclick = () => { currentLook = { ...currentLook, [activeCategory]: index }; persist(); previewLook(); renderCustomizer() }
      variants.append(b)
    })
    COLOR_NAMES.forEach(id => {
      const key = colorKey[activeCategory]
      const selected = currentLook[key] === id
      const b = el('button', `width:37px;height:37px;border-radius:50%;background:${COLOR_HEX[id]};border:${selected ? '3px solid #fff' : '2px solid #ffffff55'};box-shadow:${selected ? '0 0 0 3px #68c8ff' : 'none'};cursor:pointer;padding:0`)
      b.title = colorLabels[id]; b.setAttribute('aria-label', `${categoryLabels[activeCategory]} – màu ${colorLabels[id]}`); b.setAttribute('aria-pressed', String(selected))
      b.onclick = () => { currentLook = { ...currentLook, [key]: id }; persist(); previewLook(); renderCustomizer() }
      swatches.append(b)
    })
  }
  function previewLook() { player.restyle(currentLook); previewAvatar?.restyle(currentLook) }
  renderCustomizer(); previewLook()
  reset.onclick = () => { currentLook = { ...DEFAULT_LOOK }; persist(); previewLook(); renderCustomizer() }
  solo.onclick = () => { previewLook(); screen.remove(); stopPreview() }
  enter.onclick = () => {
    if (!name.value.trim()) { status.textContent = 'Vui lòng nhập tên của bạn.'; name.focus(); return }
    enter.setAttribute('disabled', 'true'); status.textContent = 'Đang kết nối…'
    ws?.close()
    const socket = ws = new WebSocket(url)
    socket.onopen = () => socket.send(JSON.stringify({ t: 'join', name: name.value, look: currentLook }))
    socket.onmessage = e => receive(JSON.parse(e.data))
    socket.onclose = () => {
      if (disposed || socket !== ws) return
      enter.removeAttribute('disabled')
      if (me) { note('Đã ngắt kết nối máy chủ.'); leaveAll() }
      else if (!status.textContent!.startsWith('Thành phố đã đủ người')) { status.textContent = 'Không kết nối được với máy chủ.'; solo.style.display = '' }
    }
  }

  function addRemote(p: any) {
    const avatar = new Avatar(city, p.look), pos = new T.Vector3(p.x, p.y, p.z)
    remotes.set(p.id, { avatar, tag: nameTag(city.scene, p.name), pos, goal: pos.clone(), yaw: p.yaw, hidden: p.hidden })
  }
  function removeRemote(id: number) {
    const r = remotes.get(id)
    if (!r) return
    r.avatar.remove(); r.tag.remove(); remotes.delete(id)
  }
  function leaveAll() { [...remotes.keys()].forEach(removeRemote); me?.tag.remove(); me = undefined }

  function receive(m: any) {
    if (m.t === 'full') { status.textContent = 'Thành phố đã đủ người (5/5). Vui lòng thử lại sau.'; enter.disabled = false; solo.style.display = 'none'; ws?.close() }
    else if (m.t === 'welcome') {
      previewLook(); screen.remove(); stopPreview()
      if (compact) toggle.hidden = chat.style.display !== 'none'; else chat.style.display = ''
      me = { id: m.id, tag: nameTag(city.scene, name.value.trim()) }
      m.players.forEach(addRemote)
    } else if (m.t === 'join') { addRemote(m.p); note(`${m.p.name} đã tham gia thành phố`) }
    else if (m.t === 'leave') removeRemote(m.id)
    else if (m.t === 'move') {
      const r = remotes.get(m.p.id)
      if (!r) return
      r.goal.set(m.p.x, m.p.y, m.p.z); r.yaw = m.p.yaw; r.hidden = m.p.hidden
    } else if (m.t === 'chat') {
      note(`${m.name}: ${m.text}`)
      ;(m.id === me?.id ? me?.tag : remotes.get(m.id)?.tag)?.say(m.text)
    }
  }

  return {
    update(dt: number) {
      const own = player.netState()
      if (me) {
        me.tag.sprite.position.set(own.x, own.y + 2.35, own.z); me.tag.sprite.visible = !own.hidden
        sendTimer += dt
        if (sendTimer > .1 && ws?.readyState === 1) { sendTimer = 0; ws.send(JSON.stringify({ t: 'move', ...own })) }
      }
      for (const r of remotes.values()) {
        const before = r.pos.clone()
        if (r.pos.distanceTo(r.goal) > 20) r.pos.copy(r.goal) // teleported
        else r.pos.lerp(r.goal, 1 - Math.exp(-12 * dt)) // glide between network updates
        const speed = dt ? before.distanceTo(r.pos) / dt : 0
        r.avatar.update(dt, r.pos, r.pos.y, r.yaw, speed, !r.hidden)
        r.tag.sprite.position.set(r.pos.x, r.pos.y + 2.35, r.pos.z); r.tag.sprite.visible = !r.hidden
      }
    },
    dispose() { disposed = true; ws?.close(); leaveAll(); screen.remove(); stopPreview(); chat.remove(); toggle.remove(); responsive.remove(); viewport?.removeEventListener('resize', lift); viewport?.removeEventListener('scroll', lift) },
  }
}
