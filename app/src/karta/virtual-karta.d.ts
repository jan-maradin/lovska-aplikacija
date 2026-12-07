declare module 'virtual:karta' {
  export type ListKarte = {
    id: string
    meje: [[number, number], [number, number]]
    ima: { relief: boolean; plastnice: boolean; ortofoto: boolean; vegetacija: boolean }
  }
  export const KARTA: { meje: [[number, number], [number, number]]; kosi: ListKarte[]; vir: string }
  export const ORTO16: { id: string; meje: [[number, number], [number, number]] }[]
}

interface Window {
  PLASTNICE?: Record<string, [number, number, number[]][]>
}
