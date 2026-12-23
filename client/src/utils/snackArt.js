// Styled inline SVG artwork data URLs for cinema food & drinks (zero broken URLs)
const ART_PALETTES = {
  popcorn: { bg1: '#3B0812', bg2: '#140509', accent: '#FFB347', emoji: '🍿', label: 'HOT & CRISP' },
  caramel: { bg1: '#4A2108', bg2: '#16070B', accent: '#FFD38A', emoji: '🍿', label: 'CARAMEL GOLD' },
  nachos: { bg1: '#46150A', bg2: '#120509', accent: '#FFB347', emoji: '🧀', label: 'CHEESE DIP' },
  fries: { bg1: '#4A1B0A', bg2: '#120509', accent: '#FF6B3D', emoji: '🍟', label: 'PERI-PERI' },
  samosa: { bg1: '#3B180A', bg2: '#110508', accent: '#FFB347', emoji: '🥟', label: 'DESI CLASSIC' },
  cola: { bg1: '#300511', bg2: '#0B0508', accent: '#FF2A1A', emoji: '🥤', label: 'ICE COLD' },
  coffee: { bg1: '#28130B', bg2: '#0D0508', accent: '#D8A26A', emoji: '🧋', label: 'CHILLED BREW' },
  combo: { bg1: '#4B0718', bg2: '#140509', accent: '#FFB347', emoji: '🍿🥤', label: 'VALUE COMBO' },
};

export function getSnackArtUrl(artKey = 'popcorn', title = 'SNACK') {
  const p = ART_PALETTES[artKey] || ART_PALETTES.popcorn;
  const safeTitle = String(title).replace(/[&<>"]/g, '').toUpperCase().slice(0, 18);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="420" height="260" viewBox="0 0 420 260">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${p.bg1}"/>
          <stop offset="100%" stop-color="${p.bg2}"/>
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="46%" r="48%">
          <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#0B0508" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="420" height="260" fill="url(#g)"/>
      <rect width="420" height="260" fill="url(#glow)"/>
      <rect x="12" y="12" width="396" height="236" rx="14" fill="none" stroke="${p.accent}" stroke-opacity="0.38" stroke-width="1.5"/>
      <text x="210" y="138" text-anchor="middle" font-size="82">${p.emoji}</text>
      <text x="210" y="198" text-anchor="middle" fill="${p.accent}" font-family="sans-serif" font-weight="700" font-size="11" letter-spacing="3">${p.label}</text>
      <text x="210" y="222" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="800" font-size="15" letter-spacing="1.5">${safeTitle}</text>
    </svg>
  `;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
