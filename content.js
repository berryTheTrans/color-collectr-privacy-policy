// Color Collector - Content Script
(function() {
  'use strict';

  console.log('[Color Collector] Content script loaded on:', window.location.href);

  // State tracking
  let isCtrlPressed = false;
  let isAltPressed = false;
  let isPickerActive = false;

  // Prevent multiple initializations
  if (window.colorCollectorInitialized) {
    console.log('[Color Collector] Already initialized, skipping');
    return;
  }
  window.colorCollectorInitialized = true;

  // Track key states
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Control' || e.key === 'Ctrl') {
      isCtrlPressed = true;
    }
    if (e.key === 'Alt') {
      isAltPressed = true;
    }

    // Check if both Ctrl and Alt are pressed
    if (isCtrlPressed && isAltPressed && !isPickerActive) {
      console.log('[Color Collector] Ctrl+Alt detected - Activating color picker mode');
      activatePickerMode();
    }
  }, true);

  window.addEventListener('keyup', (e) => {
    if (e.key === 'Control' || e.key === 'Ctrl') {
      isCtrlPressed = false;
    }
    if (e.key === 'Alt') {
      isAltPressed = false;
    }

    // If either key is released, deactivate picker mode
    if ((!isCtrlPressed || !isAltPressed) && isPickerActive) {
      console.log('[Color Collector] Ctrl or Alt released - Deactivating color picker mode');
      deactivatePickerMode();
    }
  }, true);

  // Reset states when window loses focus
  window.addEventListener('blur', () => {
    isCtrlPressed = false;
    isAltPressed = false;
    if (isPickerActive) {
      deactivatePickerMode();
    }
  });

  // Activate picker mode
  function activatePickerMode() {
    isPickerActive = true;
    showModeIndicator('Color Picker Mode: ON - Click to pick colors');
    document.body.style.cursor = 'crosshair';

    // Add click listener for picking colors
    document.addEventListener('click', handleColorPick, true);
  }

  // Deactivate picker mode
  function deactivatePickerMode() {
    isPickerActive = false;
    hideModeIndicator();
    document.body.style.cursor = '';

    // Remove click listener
    document.removeEventListener('click', handleColorPick, true);
  }

  // Handle color picking
  async function handleColorPick(e) {
    if (!isPickerActive) return;

    // Prevent default click behavior
    e.preventDefault();
    e.stopPropagation();

    console.log('[Color Collector] Picking color at:', e.clientX, e.clientY);

    // Capture color
    await captureColor(e.clientX, e.clientY);
  }

  // Capture color using EyeDropper API
  async function captureColor(x, y) {
    console.log('[Color Collector] Starting color capture...');

    try {
      // Check if EyeDropper API is available
      if (typeof window.EyeDropper === 'undefined') {
        console.error('[Color Collector] EyeDropper API not supported');
        showFeedback('EyeDropper not supported in this browser', 'error');
        return;
      }

      const eyeDropper = new EyeDropper();
      const result = await eyeDropper.open();

      console.log('[Color Collector] EyeDropper result:', result);

      if (result && result.sRGBHex) {
        const color = result.sRGBHex.toLowerCase();
        console.log('[Color Collector] Color picked:', color);

        // Save to storage
        await saveColor(color);

        // Show success feedback
        showFeedback(`Saved: ${color}`, 'success');
      }
    } catch (error) {
      console.log('[Color Collector] Color capture cancelled:', error.message);
    }
  }

  // Save color to storage
  async function saveColor(color) {
    try {
      console.log('[Color Collector] Saving color:', color);

      // Get existing colors
      const result = await chrome.storage.local.get(['collectedColors']);
      let colors = result.collectedColors || [];

      // Check if color already exists
      if (colors.includes(color)) {
        console.log('[Color Collector] Color already exists');
        showFeedback('Color already saved!', 'error');
        return;
      }

      // Add new color at the beginning
      colors.unshift(color);

      // Limit to 100 colors
      if (colors.length > 100) {
        colors = colors.slice(0, 100);
      }

      await chrome.storage.local.set({ collectedColors: colors });
      console.log('[Color Collector] Color saved successfully. Total colors:', colors.length);

    } catch (error) {
      console.error('[Color Collector] Error saving color:', error);
      showFeedback('Failed to save color', 'error');
    }
  }

  // Show mode indicator
  function showModeIndicator(message) {
    hideModeIndicator();

    const el = document.createElement('div');
    el.id = 'color-collector-mode-indicator';
    el.textContent = message;
    el.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #fff;
      padding: 12px 24px;
      border-radius: 30px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      font-weight: 600;
      z-index: 2147483647;
      pointer-events: none;
      box-shadow: 0 4px 20px rgba(102, 126, 234, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.2);
      animation: colorCollectorSlideDown 0.3s ease;
    `;

    document.body.appendChild(el);
  }

  // Hide mode indicator
  function hideModeIndicator() {
    const el = document.getElementById('color-collector-mode-indicator');
    if (el) {
      el.remove();
    }
  }

  // Show feedback toast
  function showFeedback(message, type = 'info') {
    // Remove existing feedback
    const existing = document.getElementById('color-collector-feedback');
    if (existing) {
      existing.remove();
    }

    const colors = {
      info: 'rgba(0, 0, 0, 0.9)',
      success: 'rgba(34, 197, 94, 0.95)',
      error: 'rgba(239, 68, 68, 0.95)'
    };

    const el = document.createElement('div');
    el.id = 'color-collector-feedback';
    el.textContent = message;
    el.style.cssText = `
      position: fixed;
      top: 70px;
      left: 50%;
      transform: translateX(-50%);
      background: ${colors[type] || colors.info};
      color: #fff;
      padding: 10px 20px;
      border-radius: 8px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      font-weight: 600;
      z-index: 2147483647;
      pointer-events: none;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.2);
      animation: colorCollectorFadeIn 0.2s ease;
    `;

    document.body.appendChild(el);

    // Auto hide after 1.5 seconds
    setTimeout(() => {
      if (el.parentNode) {
        el.remove();
      }
    }, 1500);
  }

  // Add animation styles
  if (!document.getElementById('color-collector-styles')) {
    const style = document.createElement('style');
    style.id = 'color-collector-styles';
    style.textContent = `
      @keyframes colorCollectorFadeIn {
        from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
      @keyframes colorCollectorSlideDown {
        from { opacity: 0; transform: translateX(-50%) translateY(-20px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
    `;
    document.head.appendChild(style);
  }

  console.log('[Color Collector] Initialization complete. Hold Ctrl+Alt to enable color picker mode.');
})();
