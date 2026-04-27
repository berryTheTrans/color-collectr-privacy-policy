// Color Utilities - Color conversion and manipulation functions

const ColorUtils = {
  // Convert HEX to RGB
  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  },

  // Convert RGB to HEX
  rgbToHex(r, g, b) {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toLowerCase();
  },

  // Convert RGB to HSL
  rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
      h = s = 0;
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  },

  // Convert HSL to RGB
  hslToRgb(h, s, l) {
    h /= 360;
    s /= 100;
    l /= 100;

    let r, g, b;

    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;

      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  },

  // Convert HEX to HSL
  hexToHsl(hex) {
    const rgb = this.hexToRgb(hex);
    if (!rgb) return null;
    return this.rgbToHsl(rgb.r, rgb.g, rgb.b);
  },

  // Format color based on format type
  formatColor(hex, format) {
    switch (format) {
      case 'rgb': {
        const rgb = this.hexToRgb(hex);
        return rgb ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : hex;
      }
      case 'hsl': {
        const hsl = this.hexToHsl(hex);
        return hsl ? `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` : hex;
      }
      default:
        return hex.toLowerCase();
    }
  },

  // Calculate luminance for contrast
  getLuminance(r, g, b) {
    const a = [r, g, b].map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  },

  // Calculate contrast ratio between two colors
  getContrastRatio(hex1, hex2) {
    const rgb1 = this.hexToRgb(hex1);
    const rgb2 = this.hexToRgb(hex2);
    if (!rgb1 || !rgb2) return 0;

    const lum1 = this.getLuminance(rgb1.r, rgb1.g, rgb1.b);
    const lum2 = this.getLuminance(rgb2.r, rgb2.g, rgb2.b);

    const brightest = Math.max(lum1, lum2);
    const darkest = Math.min(lum1, lum2);

    return (brightest + 0.05) / (darkest + 0.05);
  },

  // Get complementary color
  getComplementary(hex) {
    const hsl = this.hexToHsl(hex);
    if (!hsl) return hex;
    hsl.h = (hsl.h + 180) % 360;
    const rgb = this.hslToRgb(hsl.h, hsl.s, hsl.l);
    return this.rgbToHex(rgb.r, rgb.g, rgb.b);
  },

  // Get analogous colors
  getAnalogous(hex) {
    const hsl = this.hexToHsl(hex);
    if (!hsl) return [hex, hex];

    const colors = [];
    for (let i = -1; i <= 1; i++) {
      const newHsl = { ...hsl, h: (hsl.h + i * 30 + 360) % 360 };
      const rgb = this.hslToRgb(newHsl.h, newHsl.s, newHsl.l);
      colors.push(this.rgbToHex(rgb.r, rgb.g, rgb.b));
    }
    return colors;
  },

  // Get triadic colors
  getTriadic(hex) {
    const hsl = this.hexToHsl(hex);
    if (!hsl) return [hex, hex, hex];

    const colors = [];
    for (let i = 0; i < 3; i++) {
      const newHsl = { ...hsl, h: (hsl.h + i * 120) % 360 };
      const rgb = this.hslToRgb(newHsl.h, newHsl.s, newHsl.l);
      colors.push(this.rgbToHex(rgb.r, rgb.g, rgb.b));
    }
    return colors;
  },

  // Get color name (simplified)
  getColorName(hex) {
    const names = {
      '#000000': 'Black', '#ffffff': 'White', '#ff0000': 'Red',
      '#00ff00': 'Lime', '#0000ff': 'Blue', '#ffff00': 'Yellow',
      '#00ffff': 'Cyan', '#ff00ff': 'Magenta', '#c0c0c0': 'Silver',
      '#808080': 'Gray', '#800000': 'Maroon', '#808000': 'Olive',
      '#008000': 'Green', '#800080': 'Purple', '#008080': 'Teal',
      '#000080': 'Navy', '#ffa500': 'Orange', '#ffc0cb': 'Pink',
      '#a52a2a': 'Brown', '#f0f8ff': 'Alice Blue', '#faebd7': 'Antique White'
    };

    const normalized = hex.toLowerCase();
    if (names[normalized]) return names[normalized];

    // Generate descriptive name based on HSL
    const hsl = this.hexToHsl(hex);
    if (!hsl) return 'Unknown';

    const hueNames = ['Red', 'Red-Orange', 'Orange', 'Yellow-Orange', 'Yellow',
                      'Yellow-Green', 'Green', 'Cyan-Green', 'Cyan', 'Cyan-Blue',
                      'Blue', 'Blue-Violet', 'Violet', 'Magenta-Violet', 'Magenta', 'Magenta-Red'];

    const lightnessDesc = hsl.l < 20 ? 'Dark' : hsl.l > 80 ? 'Light' : '';
    const saturationDesc = hsl.s < 20 ? 'Grayish' : hsl.s > 80 ? 'Vivid' : '';
    const hueName = hueNames[Math.floor(hsl.h / 22.5)] || 'Color';

    return [lightnessDesc, saturationDesc, hueName].filter(Boolean).join(' ');
  },

  // Export colors to different formats
  exportToJSON(colors, palettes) {
    return JSON.stringify({
      colors: colors,
      palettes: palettes,
      exportedAt: Date.now()
    }, null, 2);
  },

  exportToCSS(colors, variableName = 'color') {
    let css = ':root {\n';
    colors.forEach((color, index) => {
      css += `  --${variableName}-${index + 1}: ${color};\n`;
    });
    css += '}';
    return css;
  },

  exportToCSV(colors) {
    const header = 'Index,HEX,RGB,HSL,Color Name\n';
    const rows = colors.map((color, index) => {
      const rgb = this.hexToRgb(color);
      const hsl = this.hexToHsl(color);
      const name = this.getColorName(color);
      const rgbStr = rgb ? `${rgb.r},${rgb.g},${rgb.b}` : '';
      const hslStr = hsl ? `${hsl.h},${hsl.s}%,${hsl.l}%` : '';
      return `${index + 1},${color},${rgbStr},${hslStr},${name}`;
    });
    return header + rows.join('\n');
  },

  // Import colors from JSON
  importFromJSON(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.colors && Array.isArray(data.colors)) {
        return {
          colors: data.colors,
          palettes: data.palettes || {}
        };
      }
      // Handle simple array format
      if (Array.isArray(data)) {
        return { colors: data, palettes: {} };
      }
      return null;
    } catch (e) {
      return null;
    }
  },

  // Import colors from CSV
  importFromCSV(csvString) {
    const lines = csvString.trim().split('\n');
    if (lines.length < 2) return null;

    const colors = [];
    for (let i = 1; i < lines.length; i++) {
      const columns = lines[i].split(',');
      if (columns[1] && columns[1].startsWith('#')) {
        colors.push(columns[1].toLowerCase());
      }
    }
    return { colors, palettes: {} };
  }
};

// Export for use in other scripts
window.ColorUtils = ColorUtils;
