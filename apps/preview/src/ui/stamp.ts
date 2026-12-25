/** Passport page with a circular Singapore stamp: skyline, one Merlion, name and completion date. */
export function passportStamp(date: Date) {
  const day = date.toLocaleDateString('en-SG', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  const teal = '#0b8f8a', gold = '#c58a12';
  const star = (x: number, y: number, r: number) => `<path fill="${gold}" d="${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.42 : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`; }).join('')}z"/>`;
  const mane = Array.from({ length: 13 }, (_, i) => { const a = ((62 + i * 21) * Math.PI) / 180, p = (r: number, o: number) => `${(98 - Math.cos(a + o - Math.PI / 2) * -r).toFixed(1)} ${(122 + Math.sin(a + o - Math.PI / 2) * -r).toFixed(1)}`; return `<path d="M${p(12, -0.35)}L${p(28, 0)}L${p(12, 0.35)}z"/>`; }).join('');
  return `<svg class="stamp-art" viewBox="0 0 320 320" role="img" aria-label="Singapore passport stamp dated ${day}">
  <defs>
    <path id="arc-top" d="M44 160a116 116 0 0 1 232 0"/><path id="arc-low" d="M30 160a130 130 0 0 0 260 0"/>
    <filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 2.5" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
  </defs>
  <g filter="url(#ink)">
    <g fill="none" stroke="${teal}"><circle cx="160" cy="160" r="150" stroke-width="6"/><circle cx="160" cy="160" r="141" stroke-width="1.8"/><circle cx="160" cy="160" r="101" stroke-width="2.6"/></g>
    <text fill="${teal}" font-family="Poppins" font-weight="700" font-size="30" letter-spacing="7"><textPath href="#arc-top" startOffset="50%" text-anchor="middle">SINGAPORE</textPath></text>
    <text fill="${gold}" font-family="Poppins" font-weight="600" font-size="17" letter-spacing="3.5"><textPath href="#arc-low" startOffset="50%" text-anchor="middle">CITY RIDE COMPLETE</textPath></text>
    ${star(37, 176, 9)}${star(283, 176, 9)}
    <clipPath id="disc"><circle cx="160" cy="160" r="98"/></clipPath>
    <g clip-path="url(#disc)">
      <g fill="${teal}">
        <path d="M150 178l3-54h15l-1 54zM178 178l2-54h15l1 54zM206 178l1-54h15l4 54z"/><path d="M143 117c26 7 66 7 92-3l-3 9c-26 7-61 7-86 1z"/>
        <path opacity=".55" d="M232 178v-34h11v34zM246 178v-48h12v48z"/>
      </g>
      <g fill="${gold}"><circle cx="203" cy="88" r="9"/></g>
      <g fill="${teal}">
        <path d="M78 184c-4-16-2-30 5-40l30-1c8 11 10 25 7 41z"/><path d="M80 182c-12 2-21-5-20-16 1-8 8-11 13-8-5 1-7 6-4 10 3 4 8 4 11 2z"/><path d="M61 158c-8-2-11-9-10-16 4 3 6 5 9 6 0-4 1-8 5-11 3 6 3 13 1 19z"/>
        ${mane}<ellipse cx="102" cy="122" rx="17" ry="18"/><path d="M108 113c8 0 15 3 17 8 1 4-1 6-5 6l-3 1 4 3c0 5-4 8-9 7l-9-3z"/><path d="M90 106l2-10 9 7z"/>
      </g>
      <path stroke="${gold}" stroke-width="3.6" fill="none" stroke-linecap="round" d="M125 131c12 2 18 17 19 45"/>
      <g stroke="#fbf5e6" stroke-width="2" fill="none" stroke-linecap="round"><path d="M85 152q5 5 10 0 5 5 10 0 5 5 10 0M82 162q5 5 11 0 5 5 11 0 5 5 11 0M81 172q6 5 12 0 6 5 12 0 6 5 11 0"/><path d="M110 131l9-1M88 116q-3 7 1 14M94 111q-4 9 0 21"/></g>
      <circle cx="109" cy="117" r="2.2" fill="#fbf5e6"/>
      <g stroke="${teal}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M56 184q9-6 18 0t18 0 18 0 18 0 18 0 18 0 18 0 18 0 18 0 18 0 18 0"/><path opacity=".6" d="M66 193q9-6 18 0t18 0 18 0 18 0 18 0 18 0 18 0 18 0 18 0"/></g>
    </g>
    <rect x="74" y="200" width="172" height="33" rx="5" fill="#fbf5e6" stroke="${teal}" stroke-width="2.6"/>
    <text x="160" y="223" fill="${teal}" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="20" letter-spacing="2">${day}</text>
  </g></svg>`;
}
