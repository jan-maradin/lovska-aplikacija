export function Vrtavka({ velikost = 18, className = '' }: { velikost?: number; className?: string }) {
  return (
    <svg
      width={velikost}
      height={velikost}
      viewBox="0 0 24 24"
      className={`animate-spin motion-reduce:animate-none ${className}`}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function NalaganjeStrani({ besedilo = 'Nalagam …' }: { besedilo?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center text-sivo" role="status">
      <div className="flex items-center gap-3 text-sm">
        <Vrtavka />
        {besedilo}
      </div>
    </div>
  )
}
