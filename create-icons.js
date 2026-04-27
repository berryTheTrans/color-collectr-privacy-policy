const fs = require('fs');
const path = require('path');

// Simple 128x128 icon as base64 PNG (gradient background with dropper icon)
// This is a minimal valid PNG with the icon design

// Create a simple colored square icon as base64
// Using a data URI approach - creating a 1x1 pixel and scaling

const sizes = [16, 32, 48, 128];

// Generate a simple PNG icon programmatically
function createIcon(size) {
  // Create a canvas-like RGBA buffer
  const canvas = Buffer.alloc(size * size * 4);
  
  // Fill with gradient background
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      
      // Gradient from #667eea to #764ba2
      const t = (x + y) / (size * 2);
      const r = Math.round(102 * (1 - t) + 118 * t);
      const g = Math.round(126 * (1 - t) + 75 * t);
      const b = Math.round(234 * (1 - t) + 162 * t);
      
      canvas[idx] = r;     // R
      canvas[idx + 1] = g; // G
      canvas[idx + 2] = b; // B
      canvas[idx + 3] = 255; // A
    }
  }
  
  // Add rounded corners (simple approach - make corners transparent)
  const cornerRadius = Math.floor(size / 6);
  for (let y = 0; y < cornerRadius; y++) {
    for (let x = 0; x < cornerRadius; x++) {
      const dist = Math.sqrt(x * x + y * y);
      if (dist > cornerRadius) {
        // Top-left
        canvas[(y * size + x) * 4 + 3] = 0;
        // Top-right
        canvas[(y * size + (size - 1 - x)) * 4 + 3] = 0;
        // Bottom-left
        canvas[((size - 1 - y) * size + x) * 4 + 3] = 0;
        // Bottom-right
        canvas[((size - 1 - y) * size + (size - 1 - x)) * 4 + 3] = 0;
      }
    }
  }
  
  // Add white dropper shape in center
  const centerX = Math.floor(size / 2);
  const centerY = Math.floor(size / 2);
  const dropperSize = Math.floor(size / 3);
  
  // Simple dropper shape (circle with stem)
  for (let y = centerY - dropperSize; y < centerY + dropperSize / 2; y++) {
    for (let x = centerX - dropperSize / 2; x < centerX + dropperSize / 2; x++) {
      if (y >= 0 && y < size && x >= 0 && x < size) {
        const idx = (y * size + x) * 4;
        // Create dropper shape
        const dx = x - centerX;
        const dy = y - (centerY - dropperSize / 4);
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < dropperSize / 3) {
          canvas[idx] = 255;
          canvas[idx + 1] = 255;
          canvas[idx + 2] = 255;
          canvas[idx + 3] = 240;
        }
      }
    }
  }
  
  return createPNG(canvas, size, size);
}

// Create a minimal PNG from RGBA data
function createPNG(rgba, width, height) {
  const chunks = [];
  
  // PNG signature
  const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  
  // IHDR chunk
  const ihdr = Buffer.alloc(17);
  ihdr.write('IHDR', 0);
  ihdr.writeUInt32BE(width, 4);
  ihdr.writeUInt32BE(height, 8);
  ihdr[12] = 8;  // bit depth
  ihdr[13] = 6;  // color type (RGBA)
  ihdr[14] = 0;  // compression
  ihdr[15] = 0;  // filter
  ihdr[16] = 0;  // interlace
  chunks.push(createChunk(ihdr));
  
  // IDAT chunk (compressed image data)
  const rawData = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    rawData[y * (width * 4 + 1)] = 0; // filter byte
    for (let x = 0; x < width; x++) {
      const srcIdx = (y * width + x) * 4;
      const dstIdx = y * (width * 4 + 1) + 1 + x * 4;
      rawData[dstIdx] = rgba[srcIdx];
      rawData[dstIdx + 1] = rgba[srcIdx + 1];
      rawData[dstIdx + 2] = rgba[srcIdx + 2];
      rawData[dstIdx + 3] = rgba[srcIdx + 3];
    }
  }
  
  const compressed = require('zlib').deflateSync(rawData);
  const idat = Buffer.concat([Buffer.from('IDAT'), compressed]);
  chunks.push(createChunk(idat));
  
  // IEND chunk
  chunks.push(createChunk(Buffer.from('IEND')));
  
  return Buffer.concat([signature, ...chunks]);
}

function createChunk(data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length - 4, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(require('zlib').crc32(data), 0);
  return Buffer.concat([length, data, crc]);
}

// Generate icons
const iconsDir = path.join(__dirname, 'icons');

sizes.forEach(size => {
  const png = createIcon(size);
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), png);
  console.log(`Created icon${size}.png`);
});

console.log('All icons generated successfully!');
