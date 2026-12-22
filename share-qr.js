import qrcode from './vendor/qrcode.js';

export function createShareQr(url, canvas = document.createElement('canvas')) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();

  const size = qr.getModuleCount();
  const margin = 4;
  const scale = 16;
  canvas.width = canvas.height = (size + margin * 2) * scale;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#15342c';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.isDark(row, col)) {
        context.fillRect((col + margin) * scale, (row + margin) * scale, scale, scale);
      }
    }
  }
  return canvas.toDataURL('image/png');
}
