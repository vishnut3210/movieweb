import * as THREE from 'three';

// Real 2026 Telugu theatrical releases & official posters FIRST in the 3D poster tunnel
export const SHOWCASE_MOVIES = [
  {
    id: 'dada',
    title: 'DADA',
    titleTelugu: 'దాదా',
    posterUrl: '/posters/dada.jpg',
    language: 'TELUGU',
    tagline: 'THE KING OF CHAOS',
    genre: 'ACTION',
    rating: '9.1',
    year: '2026',
    accent: '#FF2A1A',
    gold: '#FFB347',
    bgTop: '#3B0012',
    bgBottom: '#0B0508',
    motif: 'waves',
  },
  {
    id: 'peddi',
    title: 'PEDDI',
    titleTelugu: 'పెద్ది',
    posterUrl: '/posters/peddi.jpg',
    language: 'TELUGU',
    tagline: 'ONE VILLAGE. ONE LEGEND.',
    genre: 'ACTION',
    rating: '9.2',
    year: '2026',
    accent: '#FFB347',
    gold: '#FFE2B3',
    bgTop: '#2E090C',
    bgBottom: '#0B0508',
    motif: 'diamond',
  },
  {
    id: 'vrushakarma',
    title: 'VRUSHAKARMA',
    titleTelugu: 'వృషకర్మ',
    posterUrl: '/posters/vrushakarma.jpg',
    language: 'TELUGU',
    tagline: 'MYTH MEETS MYSTERY',
    genre: 'THRILLER',
    rating: '8.9',
    year: '2026',
    accent: '#FF2A1A',
    gold: '#FFB347',
    bgTop: '#21010A',
    bgBottom: '#070204',
    motif: 'beam',
  },
  {
    id: 'irumudi',
    title: 'IRUMUDI',
    titleTelugu: 'ఇరుముడి',
    posterUrl: '/posters/irumudi.jpg',
    language: 'TELUGU',
    tagline: 'SACRED JOURNEY. RECKONING.',
    genre: 'THRILLER',
    rating: '8.8',
    year: '2026',
    accent: '#FF3D2E',
    gold: '#FFB347',
    bgTop: '#4A0410',
    bgBottom: '#080306',
    motif: 'horizon',
  },
  {
    id: 'the-paradise',
    title: 'THE PARADISE',
    titleTelugu: 'ది ప్యారడైజ్',
    posterUrl: '/posters/the-paradise.jpg',
    language: 'TELUGU',
    tagline: 'NO MERCY. ONLY SURVIVAL.',
    genre: 'ACTION',
    rating: '8.9',
    year: '2026',
    accent: '#FF2A1A',
    gold: '#FFB347',
    bgTop: '#2A0415',
    bgBottom: '#080307',
    motif: 'lines',
  },
  {
    id: 'the-rajasaab',
    title: 'THE',
    subtitle: 'RAJASAAB',
    titleTelugu: 'ది రాజాసాబ్',
    posterUrl: '/posters/the-rajasaab.jpg',
    language: 'TELUGU',
    tagline: 'FANTASY HORROR COMEDY',
    genre: 'FANTASY',
    rating: '8.5',
    year: '2026',
    accent: '#FFB347',
    gold: '#FFD27A',
    bgTop: '#380909',
    bgBottom: '#0A0407',
    motif: 'eclipse',
  },
  {
    id: 'ustaad-bhagat-singh',
    title: 'USTAAD',
    subtitle: 'BHAGAT SINGH',
    titleTelugu: 'ఉస్తాద్ భగత్ సింగ్',
    posterUrl: '/posters/ustaad-bhagat-singh.jpg',
    language: 'TELUGU',
    tagline: 'STYLE MEETS THUNDER',
    genre: 'ACTION',
    rating: '8.4',
    year: '2026',
    accent: '#FF2A1A',
    gold: '#FFB347',
    bgTop: '#1E030B',
    bgBottom: '#0B0508',
    motif: 'rings',
  },
  {
    id: 'mana-shankara-vara-prasad-garu',
    title: 'MANA SHANKARA',
    subtitle: 'VARA PRASAD GARU',
    titleTelugu: 'మన శంకర వరప్రసాద్ గారు',
    posterUrl: '/posters/mana-shankara-vara-prasad-garu.jpg',
    language: 'TELUGU',
    tagline: 'FAMILY & ACTION COMEDY',
    genre: 'COMEDY',
    rating: '8.7',
    year: '2026',
    accent: '#FF5A1F',
    gold: '#FFE2B3',
    bgTop: '#241108',
    bgBottom: '#0B0508',
    motif: 'pillars',
  },
  {
    id: 'maa-inti-bangaaram',
    title: 'MAA INTI',
    subtitle: 'BANGAARAM',
    titleTelugu: 'మా ఇంటి బంగారం',
    posterUrl: '/posters/maa-inti-bangaaram.jpg',
    language: 'TELUGU',
    tagline: 'COMING SOON',
    genre: 'DRAMA',
    rating: '8.6',
    year: '2027',
    accent: '#FFB347',
    gold: '#FFE2B3',
    bgTop: '#320810',
    bgBottom: '#0B0508',
    motif: 'rings',
  },
  {
    id: 'dacoit',
    title: 'DACOIT',
    subtitle: 'A LOVE STORY',
    titleTelugu: 'డకాయిట్: ఏ లవ్ స్టోరీ',
    posterUrl: '/posters/dacoit.jpg',
    language: 'TELUGU',
    tagline: 'LOVE & VENGEANCE',
    genre: 'ACTION',
    rating: '8.6',
    year: '2027',
    accent: '#FF2A1A',
    gold: '#FFB347',
    bgTop: '#3E0412',
    bgBottom: '#080306',
    motif: 'diamond',
  },
];

function drawMotif(ctx, w, h, movie) {
  ctx.save();
  const cx = w / 2;
  const cy = h * 0.39;

  switch (movie.motif) {
    case 'eclipse': {
      const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 240);
      glow.addColorStop(0, movie.gold);
      glow.addColorStop(0.28, movie.accent);
      glow.addColorStop(1, 'rgba(11,5,8,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 240, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090306';
      ctx.beginPath();
      ctx.arc(cx, cy, 108, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = movie.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 114, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,179,71,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 210, 44, -0.22, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'waves': {
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = i % 2 === 0 ? movie.accent : movie.gold;
        ctx.globalAlpha = 0.25 + i * 0.08;
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = cy + Math.sin(x * 0.02 + i * 0.7) * (35 + i * 16);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'pillars': {
      const grad = ctx.createLinearGradient(0, 110, 0, h * 0.68);
      grad.addColorStop(0, movie.gold);
      grad.addColorStop(1, 'rgba(11,5,8,0)');
      for (let i = 0; i < 7; i++) {
        const px = 48 + i * 68;
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.14 + (i === 3 ? 0.36 : Math.abs(3 - i) * 0.02);
        ctx.fillRect(px, 90, 30, h * 0.56);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = movie.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 90, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'horizon': {
      const sunGrad = ctx.createRadialGradient(cx, cy + 40, 20, cx, cy + 40, 180);
      sunGrad.addColorStop(0, '#FFD38A');
      sunGrad.addColorStop(0.5, movie.accent);
      sunGrad.addColorStop(1, 'rgba(11,5,8,0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, cy + 40, 160, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,179,71,0.5)';
      ctx.lineWidth = 2;
      const hy = cy + 60;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(cx, hy);
        ctx.lineTo(cx + i * 95, h * 0.74);
        ctx.stroke();
      }
      for (let r = 0; r < 6; r++) {
        const y = hy + r * r * 7;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      break;
    }
    case 'diamond': {
      ctx.strokeStyle = movie.gold;
      ctx.lineWidth = 4;
      for (let s = 0; s < 3; s++) {
        const size = 90 + s * 46;
        ctx.globalAlpha = 0.85 - s * 0.25;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        ctx.restore();
      }
      const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
      core.addColorStop(0, movie.gold);
      core.addColorStop(0.5, movie.accent);
      core.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'rings': {
      for (let i = 1; i <= 6; i++) {
        ctx.strokeStyle = i % 2 === 0 ? movie.gold : movie.accent;
        ctx.globalAlpha = 0.9 - i * 0.12;
        ctx.lineWidth = 10 - i;
        ctx.beginPath();
        ctx.arc(cx, cy, i * 32, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'beam': {
      const beam = ctx.createLinearGradient(cx, 60, cx, h * 0.74);
      beam.addColorStop(0, 'rgba(255,211,138,0.85)');
      beam.addColorStop(0.45, 'rgba(255,42,26,0.32)');
      beam.addColorStop(1, 'rgba(11,5,8,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 80);
      ctx.lineTo(cx + 18, 80);
      ctx.lineTo(w - 30, h * 0.74);
      ctx.lineTo(30, h * 0.74);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = movie.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, 80, 26, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'lines':
    default: {
      for (let i = 0; i < 24; i++) {
        const lx = (i / 23) * w;
        const len = 100 + ((i * 73) % 240);
        const ly = 70 + ((i * 41) % 140);
        ctx.strokeStyle = i % 3 === 0 ? movie.gold : movie.accent;
        ctx.globalAlpha = 0.28 + ((i * 19) % 50) / 100;
        ctx.lineWidth = i % 4 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx - 26, ly + len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
  ctx.restore();
}

export function renderPosterCanvas(movie, width = 512, height = 768) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep atmospheric background gradient
  const bg = ctx.createLinearGradient(0, 0, width * 0.35, height);
  bg.addColorStop(0, movie.bgTop || '#2B0410');
  bg.addColorStop(0.55, '#12040A');
  bg.addColorStop(1, movie.bgBottom || '#0B0508');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient red glow behind motif
  const ambient = ctx.createRadialGradient(
    width / 2,
    height * 0.36,
    30,
    width / 2,
    height * 0.36,
    width * 0.65
  );
  ambient.addColorStop(0, 'rgba(255,42,26,0.28)');
  ambient.addColorStop(0.55, 'rgba(110,0,24,0.18)');
  ambient.addColorStop(1, 'rgba(11,5,8,0)');
  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, width, height);

  drawMotif(ctx, width, height, movie);

  // Dark gradient mask at bottom for crisp typography
  const fade = ctx.createLinearGradient(0, height * 0.48, 0, height);
  fade.addColorStop(0, 'rgba(11,5,8,0)');
  fade.addColorStop(0.45, 'rgba(11,5,8,0.78)');
  fade.addColorStop(1, 'rgba(11,5,8,0.98)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, height * 0.48, width, height * 0.52);

  // Gold outer border frame
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = Math.max(2, width * 0.008);
  ctx.strokeRect(18, 18, width - 36, height - 36);

  ctx.strokeStyle = 'rgba(255,42,26,0.3)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  const scale = width / 512;

  // Top label bar
  ctx.font = `600 ${Math.round(16 * scale)}px Orbitron, sans-serif`;
  ctx.fillStyle = movie.gold || '#FFB347';
  ctx.textAlign = 'left';
  ctx.fillText(movie.language || movie.genre || 'TELUGU', 44 * scale, 66 * scale);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#F8F4F6';
  ctx.fillText(`★ ${movie.rating || '8.8'}`, width - 44 * scale, 66 * scale);

  // Genre tag above title
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(13 * scale)}px Orbitron, sans-serif`;
  ctx.fillStyle = 'rgba(255,179,71,0.78)';
  ctx.fillText(movie.genre || 'IMOVIES FEATURE', width / 2, height - 236 * scale);

  // Telugu script title prominently displayed
  if (movie.titleTelugu) {
    ctx.fillStyle = '#FFD38A';
    ctx.shadowColor = 'rgba(255,179,71,0.45)';
    ctx.shadowBlur = 12 * scale;
    ctx.font = `700 ${Math.round(32 * scale)}px "Noto Sans Telugu", sans-serif`;
    ctx.fillText(movie.titleTelugu, width / 2, height - 188 * scale, width - 72 * scale);
    ctx.shadowBlur = 0;
  }

  // English main title
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(255,42,26,0.55)';
  ctx.shadowBlur = 18 * scale;
  const titleText = String(movie.title || '').toUpperCase();
  if (movie.subtitle) {
    ctx.font = `900 ${Math.round(42 * scale)}px Orbitron, sans-serif`;
    ctx.fillText(titleText, width / 2, height - 130 * scale, width - 72 * scale);
    ctx.fillStyle = movie.gold || '#FFB347';
    ctx.font = `900 ${Math.round(36 * scale)}px Orbitron, sans-serif`;
    ctx.fillText(movie.subtitle.toUpperCase(), width / 2, height - 86 * scale, width - 72 * scale);
  } else {
    ctx.font = `900 ${Math.round(40 * scale)}px Orbitron, sans-serif`;
    ctx.fillText(titleText, width / 2, height - 108 * scale, width - 72 * scale);
  }
  ctx.shadowBlur = 0;

  // Tagline
  ctx.font = `500 ${Math.round(14 * scale)}px Inter, sans-serif`;
  ctx.fillStyle = 'rgba(220,200,208,0.88)';
  ctx.fillText(movie.tagline || 'NOW PLAYING IN CINEMAS', width / 2, height - 46 * scale, width - 68 * scale);

  return canvas;
}

export function createPosterTexture(movie) {
  const canvas = renderPosterCanvas(movie, 512, 768);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createPosterDataUrl(movie) {
  return renderPosterCanvas(movie, 400, 600).toDataURL('image/png');
}
