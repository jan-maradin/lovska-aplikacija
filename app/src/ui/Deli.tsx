import { Check, Copy, Share2 } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Gumb } from './Gumb'
import { useObvestila } from './Obvestila'

/** QR koda za povezavo (za skeniranje na zboru ali s tujega telefona). */
export function QrKoda({
  vsebina,
  velikost = 220,
  oznaka,
}: {
  vsebina: string
  velikost?: number
  oznaka: string
}) {
  const [url, nastaviUrl] = useState<string | null>(null)
  useEffect(() => {
    let ziv = true
    QRCode.toDataURL(vsebina, {
      margin: 1,
      width: velikost * 2,
      color: { dark: '#1d2320', light: '#ffffff' },
    }).then((u) => ziv && nastaviUrl(u))
    return () => {
      ziv = false
    }
  }, [vsebina, velikost])
  return (
    <div
      className="grid place-items-center rounded-2xl border border-rob bg-white p-3"
      style={{ width: velikost + 24, height: velikost + 24 }}
    >
      {url ? (
        <img src={url} width={velikost} height={velikost} alt={oznaka} />
      ) : (
        <div className="h-full w-full animate-pulse rounded-lg bg-pesek-100" />
      )}
    </div>
  )
}

/** Povezava z gumboma Kopiraj in Deli (na telefonu odpre sistemsko deljenje: SMS, WhatsApp, Viber). */
export function DeliPovezavo({
  povezava,
  naslov,
  besedilo,
}: {
  povezava: string
  naslov: string
  besedilo: string
}) {
  const [kopirano, nastaviKopirano] = useState(false)
  const obvestila = useObvestila()
  const lahkoDeli = typeof navigator !== 'undefined' && 'share' in navigator

  async function kopiraj() {
    try {
      await navigator.clipboard.writeText(povezava)
      nastaviKopirano(true)
      window.setTimeout(() => nastaviKopirano(false), 2000)
    } catch {
      obvestila.napaka('Kopiranje ni uspelo. Povezavo označi in kopiraj ročno.')
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 rounded-xl border border-rob bg-pesek-50 py-1.5 pl-3 pr-1.5">
        <input
          readOnly
          value={povezava}
          onFocus={(e) => e.target.select()}
          aria-label="Povezava"
          className="min-w-0 flex-1 bg-transparent text-sm text-sivo outline-none"
        />
        <Gumb
          velikost="sm"
          vrsta="sekundarni"
          onClick={kopiraj}
          ikona={kopirano ? <Check size={15} /> : <Copy size={15} />}
        >
          {kopirano ? 'Kopirano' : 'Kopiraj'}
        </Gumb>
      </div>
      {lahkoDeli && (
        <Gumb
          vrsta="zeleni"
          polna
          ikona={<Share2 size={18} />}
          onClick={() =>
            navigator.share({ title: naslov, text: besedilo, url: povezava }).catch(() => undefined)
          }
        >
          Pošlji povezavo
        </Gumb>
      )}
    </div>
  )
}
