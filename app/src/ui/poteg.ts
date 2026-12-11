import { useRef, type PointerEvent } from 'react'

/** Poteg ročaja plošče, krajši od tega (v px), je tap, ne poteg. */
export const PRAG_POTEGA = 30

/** Poteg ročaja: gor (true), dol (false), kratek premik ni poteg (null). */
export function odlocitevPotega(dy: number): boolean | null {
  if (dy < -PRAG_POTEGA) return true
  if (dy > PRAG_POTEGA) return false
  return null
}

/**
 * Dogodki za ročaj spodnje plošče: poteg gor/dol ali tap. Klik, ki ga brskalnik sproži
 * po potegu, se preskoči. Ročaj naj ima `touch-none`, da poteg ne drsi strani.
 */
export function usePotegRocaja(obPotegu: (gor: boolean) => void, obTapu: () => void) {
  const zacetek = useRef<number | null>(null)
  const bilPoteg = useRef(false)
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      e.currentTarget.setPointerCapture?.(e.pointerId)
      zacetek.current = e.clientY
      bilPoteg.current = false
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      if (zacetek.current === null) return
      const gor = odlocitevPotega(e.clientY - zacetek.current)
      zacetek.current = null
      if (gor !== null) {
        bilPoteg.current = true
        obPotegu(gor)
      }
    },
    onPointerCancel() {
      zacetek.current = null
    },
    onClick() {
      if (bilPoteg.current) {
        bilPoteg.current = false
        return
      }
      obTapu()
    },
  }
}
