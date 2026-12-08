/** Zmanjša fotografijo pred nalaganjem (telefoni dajo 4–8 MB; omejitev v Storage je 5 MB). */
export async function zmanjsajSliko(datoteka: File, najvec = 1600, kakovost = 0.82): Promise<Blob> {
  const bitna = await createImageBitmap(datoteka)
  const faktor = Math.min(1, najvec / Math.max(bitna.width, bitna.height))
  const platno = document.createElement('canvas')
  platno.width = Math.round(bitna.width * faktor)
  platno.height = Math.round(bitna.height * faktor)
  platno.getContext('2d')!.drawImage(bitna, 0, 0, platno.width, platno.height)
  bitna.close()
  return new Promise((res, rej) =>
    platno.toBlob(
      (b) => (b ? res(b) : rej(new Error('Slike ni mogoče pretvoriti.'))),
      'image/jpeg',
      kakovost,
    ),
  )
}
