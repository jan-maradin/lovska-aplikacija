// Izvoz v CSV za preglednico (Excel v slovenskih nastavitvah pričakuje podpičje in BOM za šumnike).

function celica(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function vCsv(vrstice: readonly (readonly unknown[])[]): string {
  return '\uFEFF' + vrstice.map((v) => v.map(celica).join(';')).join('\r\n')
}

export function prenesiDatoteko(ime: string, vsebina: string, vrsta = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([vsebina], { type: vrsta }))
  const a = Object.assign(document.createElement('a'), { href: url, download: ime })
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Ime datoteke brez šumnikov in presledkov. */
export function varnoIme(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}
