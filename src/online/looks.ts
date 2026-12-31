/** Appearance configuration shared by local and networked player avatars. */
export type CharacterColor = 'black' | 'white' | 'red' | 'blue' | 'yellow' | 'darkBrown'
export type Look = {
  upper: number; lower: number; shoes: number; hairstyle: number
  upperColor: CharacterColor; lowerColor: CharacterColor; shoesColor: CharacterColor; hairColor: CharacterColor
}
export const DEFAULT_LOOK: Look = {
  upper: 0, lower: 0, shoes: 5, hairstyle: 0,
  upperColor: 'black', lowerColor: 'blue', shoesColor: 'darkBrown', hairColor: 'darkBrown',
}
export const COLORS: Record<CharacterColor, number> = {
  black: 0x161616, white: 0xf4f4f4, red: 0xe53935, blue: 0x1565c0, yellow: 0xfdd835, darkBrown: 0x4e342e,
}
export const COLOR_NAMES: CharacterColor[] = ['black', 'white', 'red', 'blue', 'yellow', 'darkBrown']
export const COLOR_HEX: Record<CharacterColor, string> = {
  black: '#000000', white: '#FFFFFF', red: '#E53935', blue: '#1565C0', yellow: '#FDD835', darkBrown: '#4E342E',
}
export const CATEGORY_OPTIONS = {
  upper: ['Áo thun', 'Áo polo', 'Áo hoodie', 'Áo khoác bomber', 'Áo sơ mi', 'Áo đấu thể thao'],
  lower: ['Quần jeans ôm', 'Quần jeans ống đứng', 'Quần tây', 'Quần túi hộp', 'Quần jogger', 'Quần short'],
  shoes: ['Giày sneaker thời trang', 'Giày chạy bộ', 'Giày bóng rổ', 'Giày da trang trọng', 'Giày thường ngày', 'Bốt'],
  hairstyle: ['Tóc ngắn tạo kiểu', 'Tóc rẽ ngôi', 'Tóc vuốt ngược', 'Tóc rối tự nhiên', 'Tóc layer vừa', 'Tóc húi cua'],
} as const
export function normalizeLook(input: any): Look {
  const valid = (v: any): v is CharacterColor => COLOR_NAMES.includes(v)
  const base = { ...DEFAULT_LOOK }
  return {
    upper: Number.isInteger(input?.upper) && input.upper >= 0 && input.upper < 6 ? input.upper : base.upper,
    lower: Number.isInteger(input?.lower) && input.lower >= 0 && input.lower < 6 ? input.lower : base.lower,
    shoes: Number.isInteger(input?.shoes) && input.shoes >= 0 && input.shoes < 6 ? input.shoes : base.shoes,
    hairstyle: Number.isInteger(input?.hairstyle) && input.hairstyle >= 0 && input.hairstyle < 6 ? input.hairstyle : base.hairstyle,
    upperColor: valid(input?.upperColor) ? input.upperColor : base.upperColor,
    lowerColor: valid(input?.lowerColor) ? input.lowerColor : base.lowerColor,
    shoesColor: valid(input?.shoesColor) ? input.shoesColor : base.shoesColor,
    hairColor: valid(input?.hairColor) ? input.hairColor : base.hairColor,
  }
}
