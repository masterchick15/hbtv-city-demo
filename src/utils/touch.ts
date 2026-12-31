/** True on phones and tablets, where keyboard instructions don't apply. */
export const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
