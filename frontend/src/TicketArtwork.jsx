export const tickets = [
  { name: 'CULTURE', category: 'Culture', background: '#D8AC72', fill: '#30251D', rotation: -15, offset: 20, delay: 120 },
  { name: 'SPORT', category: 'Sports', background: '#344B3E', fill: '#F8F1E7', rotation: -8, offset: 0, delay: 200 },
  { name: 'LIVE', category: 'Music', background: '#9E381D', fill: '#F8F1E7', rotation: 0, offset: -12, delay: 280 },
  { name: 'TECH', category: 'Technology', background: '#343B53', fill: '#F8F1E7', rotation: 8, offset: 0, delay: 360 },
  { name: 'COMEDY', category: 'Comedy', background: '#D9B69D', fill: '#30251D', rotation: 15, offset: 20, delay: 440 },
]

// Shapes, coordinates and colours are from the locked Evently reference.
function Artwork({ name, fill }) {
  switch (name) {
    case 'CULTURE':
      return <>
        <circle cx="40" cy="63" r="23" fill={fill} />
        <rect x="17" y="62" width="46" height="35" fill="#9E381D" />
        <path d="M17 97 L63 35" stroke="#F8F1E7" strokeWidth="8" />
      </>
    case 'SPORT':
      return <>
        <rect x="14" y="31" width="52" height="76" fill="none" stroke={fill} strokeWidth="1.5" />
        <path d="M14 69 H66 M40 31 V107 M23 31 V107 M57 31 V107" stroke={fill} strokeWidth=".8" />
        <circle cx="48" cy="53" r="12" fill="#D4BC70" />
      </>
    case 'LIVE':
      return <>
        <circle cx="40" cy="67" r="29" fill="#262019" />
        {[23, 19, 15].map((radius) => <circle key={radius} cx="40" cy="67" r={radius}
          fill="none" stroke="#E7C5A0" strokeOpacity=".65" strokeWidth=".7" />)}
        <circle cx="40" cy="67" r="9" fill="#D8AC72" />
        <circle cx="40" cy="67" r="2" fill="#262019" />
      </>
    case 'TECH':
      return [0, 1, 2, 3].map((column) => <path key={column}
        d={`M${12 + column * 13} 34 V104 H${25 + column * 13} V48 Z`}
        fill={fill} opacity={.22 + column * .18} />)
    case 'COMEDY':
      return <>
        <path d="M15 33 H65 V101 H15Z" fill="#78311E" />
        <ellipse cx="40" cy="58" rx="8" ry="15" fill="#E7C5A0" />
        <path d="M28 60 Q28 82 40 82 Q52 82 52 60 M40 82 V98 M28 98 H52"
          stroke="#E7C5A0" fill="none" strokeWidth="2" />
      </>
  }
}

export function TicketBarcode({ fill, y = 0 }) {
  return Array.from({ length: 29 }, (_, bar) => <rect key={bar} x={8 + bar * 2.2} y={y}
    width={bar % 3 === 0 ? 1.6 : .8} height="14" fill={fill} />)
}

export function TicketArtwork({ name }) {
  const index = tickets.findIndex((ticket) => ticket.name === name)
  const { background, fill } = tickets[index]
  return <svg viewBox="0 0 80 176" role="img" aria-label={`${name} ticket`}>
    <rect width="80" height="176" fill={background} rx="1" />
    <text x="8" y="13" fontSize="5.5" fontFamily="Arial,sans-serif" letterSpacing="1" fill={fill}>EVENTLY / 0{index + 1}</text>
    <path d="M7 20 H73" stroke={fill} strokeOpacity=".5" strokeWidth=".7" />
    <Artwork name={name} fill={fill} />
    <text x="40" y="122" fontFamily="Georgia,serif" fontSize={name === 'LIVE' ? 21 : 12}
      fontWeight="bold" textAnchor="middle" fill={fill}>{name}.</text>
    <path d="M0 133 H80" stroke={fill} strokeDasharray="3 2" strokeOpacity=".7" />
    <circle cx="0" cy="133" r="4" fill="#F8F1E7" />
    <circle cx="80" cy="133" r="4" fill="#F8F1E7" />
    <text x="8" y="145" fontSize="5" letterSpacing=".8" fill={fill}>EXPERIENCE MORE</text>
    <TicketBarcode fill={fill} y={151} />
  </svg>
}

export function CategoryArtwork({ category }) {
  const ticket = tickets.find((entry) => entry.category.toLowerCase() === category.toLowerCase())
  if (!ticket) return null
  return <svg className="category-artwork" viewBox="0 0 240 108" aria-hidden="true" focusable="false">
    <rect width="240" height="108" fill={ticket.background} />
    <path d="M20 14 H220 M20 94 H220" stroke={ticket.fill} strokeOpacity=".32" strokeDasharray="3 4" />
    <g transform="translate(80 -13)"><Artwork name={ticket.name} fill={ticket.fill} /></g>
  </svg>
}
