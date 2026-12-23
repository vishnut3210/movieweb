import QRCode from 'qrcode';
import * as THREE from 'three';

export async function createTicketTexture(payload = 'IMOVIES-DEMO-TICKET-A12-IMAX') {
  const width = 1024;
  const height = 460;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Rich obsidian-crimson gradient body
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#1D060E');
  bg.addColorStop(0.55, '#0F0509');
  bg.addColorStop(1, '#22090F');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle metallic shimmer diagonal
  const shimmer = ctx.createLinearGradient(0, 0, width * 0.85, height);
  shimmer.addColorStop(0, 'rgba(255,179,71,0.08)');
  shimmer.addColorStop(0.45, 'rgba(255,42,26,0.06)');
  shimmer.addColorStop(0.55, 'rgba(255,211,138,0.14)');
  shimmer.addColorStop(1, 'rgba(11,5,8,0)');
  ctx.fillStyle = shimmer;
  ctx.fillRect(0, 0, width, height);

  // Gold foil border
  ctx.strokeStyle = '#FFB347';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  ctx.strokeStyle = 'rgba(255,42,26,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, width - 60, height - 60);

  // Perforation divider line
  const dividerX = 688;
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dividerX, 24);
  ctx.lineTo(dividerX, height - 24);
  ctx.stroke();
  ctx.restore();

  // Brand header
  ctx.fillStyle = '#FFB347';
  ctx.font = '800 28px Orbitron, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('IMOVIES', 60, 82);

  // Gold pill badge
  ctx.fillStyle = 'rgba(255,42,26,0.22)';
  ctx.strokeStyle = '#FF2A1A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(508, 52, 140, 36, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFD38A';
  ctx.font = '700 15px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IMAX 3D', 578, 76);

  // Movie Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 54px Orbitron, sans-serif';
  ctx.fillText('SOLAR DRIFT', 60, 166);

  ctx.fillStyle = '#FFB347';
  ctx.font = '500 18px Inter, sans-serif';
  ctx.fillText('ADMIT ONE • PREMIUM RECLINER EXPERIENCE', 60, 204);

  // Horizontal accent rule
  const ruleGrad = ctx.createLinearGradient(60, 0, 650, 0);
  ruleGrad.addColorStop(0, '#FF2A1A');
  ruleGrad.addColorStop(0.6, '#FFB347');
  ruleGrad.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(60, 228, 590, 3);

  // Metadata grid
  const drawMeta = (label, value, x, y) => {
    ctx.fillStyle = '#9F8590';
    ctx.font = '600 13px Orbitron, sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#F8F4F6';
    ctx.font = '700 24px Inter, sans-serif';
    ctx.fillText(value, x, y + 32);
  };

  drawMeta('THEATRE', 'IMovies Luxe', 60, 272);
  drawMeta('AUDITORIUM', 'Hall 01', 310, 272);
  drawMeta('SHOWTIME', '08:45 PM', 500, 272);

  drawMeta('ROW / SEAT', 'A12 • A13', 60, 362);
  drawMeta('DATE', 'TONIGHT', 310, 362);
  drawMeta('CODE', 'IMV-9482', 500, 362);

  // Right stub QR container
  const qrBoxSize = 236;
  const qrX = dividerX + (width - dividerX - qrBoxSize) / 2;
  const qrY = 78;

  ctx.fillStyle = '#FFF9F0';
  ctx.beginPath();
  ctx.roundRect(qrX - 12, qrY - 12, qrBoxSize + 24, qrBoxSize + 24, 16);
  ctx.fill();

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, payload, {
    width: qrBoxSize,
    margin: 1,
    color: {
      dark: '#14050A',
      light: '#FFF9F0',
    },
  });
  ctx.drawImage(qrCanvas, qrX, qrY, qrBoxSize, qrBoxSize);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB347';
  ctx.font = '700 15px Orbitron, sans-serif';
  ctx.fillText('SCAN AT ENTRY', dividerX + (width - dividerX) / 2, 366);

  ctx.fillStyle = '#CBB8BF';
  ctx.font = '500 13px Inter, sans-serif';
  ctx.fillText('IMV-9482 • VERIFIED', dividerX + (width - dividerX) / 2, 394);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
