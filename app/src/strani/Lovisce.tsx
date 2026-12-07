import { Karta } from '@/karta/Karta'

/** Karta lovišča. Urejanje meje in stalnih točk pride v naslednjem koraku. */
export default function Lovisce() {
  return (
    <div className="-mx-4 -mt-5 sm:-mx-6 lg:-mx-10 lg:-mt-10">
      <Karta className="h-[calc(100dvh-56px-64px-env(safe-area-inset-bottom))] lg:h-dvh" />
    </div>
  )
}
