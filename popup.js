// Color Collector Extension - Popup Script with Full Features
(function() {
  'use strict';

  // DOM Elements
  const colorGrid = document.getElementById('colorGrid');
  const emptyState = document.getElementById('emptyState');
  const pickColorBtn = document.getElementById('pickColorBtn');
  const clearAllBtn = document.getElementById('clearAllBtn');
  const undoBtn = document.getElementById('undoBtn');
  const toast = document.getElementById('toast');

  // Settings elements
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsDropdown = document.getElementById('settingsDropdown');
  const settingsLoggedOut = document.getElementById('settingsLoggedOut');
  const settingsLoggedIn = document.getElementById('settingsLoggedIn');
  const settingsLoginBtn = document.getElementById('settingsLoginBtn');
  const settingsLogoutBtn = document.getElementById('settingsLogoutBtn');
  const settingsSyncBtn = document.getElementById('settingsSyncBtn');
  const settingsProvider = document.getElementById('settingsProvider');

  // Format options
  const formatHex = document.getElementById('formatHex');
  const formatRgb = document.getElementById('formatRgb');
  const formatHsl = document.getElementById('formatHsl');

  // Export/Import
  const exportJson = document.getElementById('exportJson');
  const exportCss = document.getElementById('exportCss');
  const exportCsv = document.getElementById('exportCsv');
  const importBtn = document.getElementById('importBtn');
  const importFile = document.getElementById('importFile');

  // Search
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');

  // Auth section elements
  const authSection = document.getElementById('authSection');
  const authOptions = document.querySelector('.auth-options');
  const githubTokenForm = document.getElementById('githubTokenForm');
  const googleLoginBtn = document.getElementById('googleLoginBtn');
  const githubLoginBtn = document.getElementById('githubLoginBtn');
  const cancelAuthBtn = document.getElementById('cancelAuthBtn');
  const githubTokenInput = document.getElementById('githubTokenInput');
  const githubConnectBtn = document.getElementById('githubConnectBtn');
  const backFromGithubBtn = document.getElementById('backFromGithubBtn');

  // User info bar
  const userInfoBar = document.getElementById('userInfoBar');
  const userAvatar = document.getElementById('userAvatar');
  const userName = document.getElementById('userName');
  const providerBadge = document.getElementById('providerBadge');

  // Modal
  const colorModal = document.getElementById('colorModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const modalColorPreview = document.getElementById('modalColorPreview');
  const modalColorName = document.getElementById('modalColorName');
  const modalHex = document.getElementById('modalHex');
  const modalRgb = document.getElementById('modalRgb');
  const modalHsl = document.getElementById('modalHsl');
  const harmonyColors = document.getElementById('harmonyColors');
  const contrastLight = document.getElementById('contrastLight');
  const contrastDark = document.getElementById('contrastDark');

  // State
  let colors = [];
  let filteredColors = [];
  let auth = null;
  let settingsOpen = false;
  let currentFormat = 'hex';
  let undoStack = [];
  let dragStartIndex = null;

  // Initialize
  document.addEventListener('DOMContentLoaded', async () => {
    auth = new ColorCollectorAuth();
    await loadSettings();
    await loadColors();
    updateFormatButtons();
    renderColors();
    setupEventListeners();
    await updateAuthUI();

    // Listen for storage changes
    chrome.storage.onChanged.addListener(handleStorageChange);
  });

  // Load settings
  async function loadSettings() {
    const result = await chrome.storage.local.get(['colorFormat']);
    currentFormat = result.colorFormat || 'hex';
  }

  // Save settings
  async function saveSettings() {
    await chrome.storage.local.set({
      colorFormat: currentFormat
    });
  }

  // Load colors
  async function loadColors() {
    try {
      const result = await chrome.storage.local.get(['collectedColors']);
      colors = result.collectedColors || [];
      filteredColors = [...colors];
    } catch (error) {
      console.error('Error loading colors:', error);
      colors = [];
      filteredColors = [];
    }
  }

  // Save colors
  async function saveColors() {
    try {
      await chrome.storage.local.set({ collectedColors: colors });
      saveUndoState();
      await auth.saveColorsToCloud(colors);
    } catch (error) {
      console.error('Error saving colors:', error);
    }
  }

  // Save undo state
  function saveUndoState() {
    undoStack.push([...colors]);
    if (undoStack.length > 10) {
      undoStack.shift();
    }
  }

  // Undo
  async function undo() {
    if (undoStack.length > 0) {
      colors = undoStack.pop();
      await chrome.storage.local.set({ collectedColors: colors });
      renderColors();
      showToast('Undo successful', 'success');
    } else {
      showToast('Nothing to undo', 'error');
    }
  }

  // Update format buttons
  function updateFormatButtons() {
    formatHex.classList.toggle('active', currentFormat === 'hex');
    formatRgb.classList.toggle('active', currentFormat === 'rgb');
    formatHsl.classList.toggle('active', currentFormat === 'hsl');
  }

  // Set format
  async function setFormat(format) {
    currentFormat = format;
    updateFormatButtons();
    await saveSettings();
    renderColors();
    showToast(`Format set to ${format.toUpperCase()}`, 'success');
  }

  // Filter colors
  function filterColors(query) {
    if (!query) {
      filteredColors = [...colors];
    } else {
      const lowerQuery = query.toLowerCase();
      filteredColors = colors.filter(color => {
        const hex = color.toLowerCase();
        const rgb = ColorUtils.formatColor(color, 'rgb').toLowerCase();
        const hsl = ColorUtils.formatColor(color, 'hsl').toLowerCase();
        const name = ColorUtils.getColorName(color).toLowerCase();
        return hex.includes(lowerQuery) || rgb.includes(lowerQuery) ||
               hsl.includes(lowerQuery) || name.includes(lowerQuery);
      });
    }
    renderColors();
  }

  // Render color grid
  function renderColors() {
    colorGrid.innerHTML = '';

    const displayColors = filteredColors.length > 0 || searchInput.value ? filteredColors : colors;

    if (displayColors.length === 0) {
      emptyState.classList.add('visible');
      colorGrid.style.display = 'none';
      return;
    }

    emptyState.classList.remove('visible');
    colorGrid.style.display = 'grid';

    displayColors.forEach((color, index) => {
      const slot = createColorSlot(color, index);
      colorGrid.appendChild(slot);
    });

    // Add empty slots to fill the last row
    const remainder = displayColors.length % 3;
    if (remainder !== 0) {
      const emptySlotsNeeded = 3 - remainder;
      for (let i = 0; i < emptySlotsNeeded; i++) {
        const emptySlot = createEmptySlot();
        colorGrid.appendChild(emptySlot);
      }
    }
  }

  // Create a color slot element
  function createColorSlot(color, index) {
    const slot = document.createElement('div');
    slot.className = 'color-slot';
    slot.dataset.index = index;
    slot.dataset.color = color;
    slot.draggable = true;

    const preview = document.createElement('div');
    preview.className = 'color-preview';
    preview.style.backgroundColor = color;

    const code = document.createElement('div');
    code.className = 'color-code';
    code.textContent = ColorUtils.formatColor(color, currentFormat);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.innerHTML = '×';
    deleteBtn.title = 'Remove color';
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteColor(index);
    });

    slot.appendChild(preview);
    slot.appendChild(code);
    slot.appendChild(deleteBtn);

    // Click to open modal
    slot.addEventListener('click', () => {
      openColorModal(color);
    });

    // Drag events
    slot.addEventListener('dragstart', handleDragStart);
    slot.addEventListener('dragover', handleDragOver);
    slot.addEventListener('drop', handleDrop);
    slot.addEventListener('dragend', handleDragEnd);

    return slot;
  }

  // Create an empty slot element
  function createEmptySlot() {
    const slot = document.createElement('div');
    slot.className = 'color-slot empty';

    const preview = document.createElement('div');
    preview.className = 'color-preview';

    const code = document.createElement('div');
    code.className = 'color-code';
    code.textContent = 'Empty';

    slot.appendChild(preview);
    slot.appendChild(code);

    return slot;
  }

  // Drag and drop handlers
  function handleDragStart(e) {
    dragStartIndex = +this.dataset.index;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');
  }

  function handleDrop(e) {
    e.preventDefault();
    this.classList.remove('drag-over');
    const dragEndIndex = +this.dataset.index;

    if (dragStartIndex !== dragEndIndex && !isNaN(dragStartIndex) && !isNaN(dragEndIndex)) {
      swapColors(dragStartIndex, dragEndIndex);
    }
  }

  function handleDragEnd() {
    this.classList.remove('dragging');
    document.querySelectorAll('.color-slot').forEach(slot => {
      slot.classList.remove('drag-over');
    });
  }

  // Swap colors
  async function swapColors(fromIndex, toIndex) {
    saveUndoState();
    const temp = colors[fromIndex];
    colors.splice(fromIndex, 1);
    colors.splice(toIndex, 0, temp);
    await saveColors();
    renderColors();
  }

  // Delete a color
  async function deleteColor(index) {
    saveUndoState();
    colors.splice(index, 1);
    await saveColors();
    renderColors();
    showToast('Color removed', 'success');
  }

  // Clear all colors
  async function clearAllColors() {
    if (colors.length === 0) return;

    if (confirm('Are you sure you want to clear all colors?')) {
      saveUndoState();
      colors = [];
      await saveColors();
      renderColors();
      showToast('All colors cleared', 'success');
    }
  }

  // Open color modal
  function openColorModal(color) {
    const rgb = ColorUtils.hexToRgb(color);
    const hsl = ColorUtils.hexToHsl(color);

    modalColorPreview.style.backgroundColor = color;
    modalColorName.textContent = ColorUtils.getColorName(color);
    modalHex.textContent = color.toLowerCase();
    modalRgb.textContent = rgb ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : '';
    modalHsl.textContent = hsl ? `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` : '';

    // Set contrast preview
    contrastLight.style.color = color;
    contrastDark.style.color = color;

    // Generate harmonies
    harmonyColors.innerHTML = '';
    const harmonies = [
      { name: 'Original', color: color },
      { name: 'Complementary', color: ColorUtils.getComplementary(color) },
      ...ColorUtils.getAnalogous(color).slice(1).map((c, i) => ({
        name: i === 0 ? 'Analogous -' : 'Analogous +',
        color: c
      })),
      ...ColorUtils.getTriadic(color).slice(1).map((c, i) => ({
        name: i === 0 ? 'Triadic 1' : 'Triadic 2',
        color: c
      }))
    ];

    harmonies.forEach(h => {
      const div = document.createElement('div');
      div.className = 'harmony-color';
      div.style.backgroundColor = h.color;
      div.title = `${h.name}: ${h.color}`;
      div.addEventListener('click', () => {
        copyToClipboard(h.color);
      });
      harmonyColors.appendChild(div);
    });

    colorModal.classList.remove('hidden');
  }

  // Close color modal
  function closeColorModal() {
    colorModal.classList.add('hidden');
  }

  // Copy from modal
  function copyFromModal(format) {
    let text = '';
    switch (format) {
      case 'hex': text = modalHex.textContent; break;
      case 'rgb': text = modalRgb.textContent; break;
      case 'hsl': text = modalHsl.textContent; break;
    }
    if (text) {
      copyToClipboard(text);
    }
  }

  // Copy to clipboard
  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied: ${text}`, 'success');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      showToast('Failed to copy', 'error');
    }
  }

  // Export functions
  function exportToJSON() {
    const data = ColorUtils.exportToJSON(colors, {});
    downloadFile(data, 'color-collector.json', 'application/json');
    showToast('Exported to JSON', 'success');
  }

  function exportToCSS() {
    const data = ColorUtils.exportToCSS(colors);
    downloadFile(data, 'color-collector.css', 'text/css');
    showToast('Exported to CSS', 'success');
  }

  function exportToCSV() {
    const data = ColorUtils.exportToCSV(colors);
    downloadFile(data, 'color-collector.csv', 'text/csv');
    showToast('Exported to CSV', 'success');
  }

  // Download file
  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Import colors
  function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target.result;
      let result = null;

      if (file.name.endsWith('.json')) {
        result = ColorUtils.importFromJSON(content);
      } else if (file.name.endsWith('.csv')) {
        result = ColorUtils.importFromCSV(content);
      }

      if (result && result.colors) {
        saveUndoState();
        colors = [...new Set([...colors, ...result.colors])];
        await saveColors();
        renderColors();
        showToast(`Imported ${result.colors.length} colors`, 'success');
      } else {
        showToast('Failed to import file', 'error');
      }
    };
    reader.readAsText(file);
    importFile.value = '';
  }

  // Show toast notification
  function showToast(message, type = 'success') {
    toast.textContent = message;
    toast.className = 'toast visible ' + type;

    setTimeout(() => {
      toast.classList.remove('visible');
    }, 2000);
  }

  // Handle storage changes
  async function handleStorageChange(changes, namespace) {
    if (namespace === 'local' && changes.collectedColors) {
      console.log('[Popup] Colors changed in storage, updating...');
      colors = changes.collectedColors.newValue || [];
      filteredColors = [...colors];
      renderColors();
    }
  }

  // Update auth UI
  async function updateAuthUI() {
    const isLoggedIn = await auth.isLoggedIn();

    if (isLoggedIn) {
      const authData = await auth.getAuthData();
      userInfoBar.classList.remove('hidden');
      userAvatar.src = authData.avatar;
      userName.textContent = authData.username;
      providerBadge.textContent = authData.provider;
      settingsLoggedOut.classList.add('hidden');
      settingsLoggedIn.classList.remove('hidden');
      settingsProvider.textContent = `${authData.provider} Connected`;
      authSection.classList.add('hidden');
    } else {
      userInfoBar.classList.add('hidden');
      settingsLoggedOut.classList.remove('hidden');
      settingsLoggedIn.classList.add('hidden');
      authSection.classList.add('hidden');
    }
  }

  // Toggle settings dropdown
  function toggleSettings() {
    settingsOpen = !settingsOpen;
    settingsDropdown.classList.toggle('hidden', !settingsOpen);
  }

  // Show auth section
  function showAuthSection() {
    authSection.classList.remove('hidden');
    authOptions.classList.remove('hidden');
    githubTokenForm.classList.add('hidden');
    settingsDropdown.classList.add('hidden');
    settingsOpen = false;
  }

  // Hide auth section
  function hideAuthSection() {
    authSection.classList.add('hidden');
    authOptions.classList.remove('hidden');
    githubTokenForm.classList.add('hidden');
  }

  // Show GitHub token form
  function showGithubTokenForm() {
    authOptions.classList.add('hidden');
    githubTokenForm.classList.remove('hidden');
  }

  // Show provider selection
  function showProviderSelection() {
    authOptions.classList.remove('hidden');
    githubTokenForm.classList.add('hidden');
  }

  // Handle Google login
  async function handleGoogleLogin() {
    if (googleLoginBtn.disabled) {
      showToast('Google requires OAuth setup. Use GitHub instead!', 'error');
      return;
    }

    try {
      googleLoginBtn.style.opacity = '0.5';
      googleLoginBtn.disabled = true;
      await auth.loginWithGoogle();
      await updateAuthUI();
      const cloudColors = await auth.loadColorsFromCloud();
      if (cloudColors && cloudColors.length > 0) {
        colors = cloudColors;
        await chrome.storage.local.set({ collectedColors: colors });
        renderColors();
        showToast('Logged in & colors synced!', 'success');
      } else {
        showToast('Logged in with Google!', 'success');
      }
    } catch (error) {
      console.error('Google login error:', error);
      showToast(error.message || 'Google login failed', 'error');
    } finally {
      googleLoginBtn.style.opacity = '1';
      googleLoginBtn.disabled = false;
    }
  }

  // Handle GitHub login
  async function handleGithubLogin() {
    const token = githubTokenInput.value.trim();
    if (!token) {
      showToast('Please enter a token', 'error');
      return;
    }

    try {
      githubConnectBtn.textContent = 'Connecting...';
      githubConnectBtn.disabled = true;
      await auth.loginWithGitHub(token);
      await updateAuthUI();
      const cloudColors = await auth.loadColorsFromCloud();
      if (cloudColors && cloudColors.length > 0) {
        const localColors = colors || [];
        const mergedColors = [...new Set([...localColors, ...cloudColors])];
        colors = mergedColors;
        await chrome.storage.local.set({ collectedColors: colors });
        renderColors();
        showToast('Logged in & colors synced!', 'success');
      } else {
        showToast('Logged in with GitHub!', 'success');
      }
      githubTokenInput.value = '';
    } catch (error) {
      console.error('GitHub login error:', error);
      showToast(error.message || 'Invalid token', 'error');
    } finally {
      githubConnectBtn.textContent = 'Connect';
      githubConnectBtn.disabled = false;
    }
  }

  // Handle logout
  async function handleLogout() {
    await auth.logout();
    await updateAuthUI();
    settingsDropdown.classList.add('hidden');
    settingsOpen = false;
    showToast('Logged out', 'success');
  }

  // Handle sync
  async function handleSync() {
    try {
      settingsSyncBtn.style.opacity = '0.5';
      settingsSyncBtn.textContent = 'Syncing...';
      const localColors = [...colors];
      let cloudColors = null;
      try {
        cloudColors = await auth.loadColorsFromCloud();
      } catch (e) {
        console.log('[Popup] Could not load cloud colors:', e.message);
      }
      if (cloudColors && Array.isArray(cloudColors) && cloudColors.length > 0) {
        const mergedColors = [...new Set([...localColors, ...cloudColors])];
        colors = mergedColors;
        await chrome.storage.local.set({ collectedColors: colors });
        renderColors();
      }
      const colorsToUpload = colors.length > 0 ? colors : localColors;
      if (colorsToUpload.length > 0) {
        const success = await auth.saveColorsToCloud(colorsToUpload);
        if (success) {
          showToast(`Synced! ${colorsToUpload.length} colors saved to cloud`, 'success');
        } else {
          showToast('Upload failed', 'error');
        }
      } else {
        showToast('No colors to sync', 'info');
      }
    } catch (error) {
      console.error('Sync error:', error);
      showToast('Sync failed: ' + error.message, 'error');
    } finally {
      settingsSyncBtn.style.opacity = '1';
      settingsSyncBtn.textContent = 'Sync Now';
    }
  }

  // Open EyeDropper color picker
  async function openColorPicker() {
    try {
      if (!('EyeDropper' in window)) {
        showToast('Color picker not supported in this browser', 'error');
        return;
      }
      window.close();
      await chrome.runtime.sendMessage({ action: 'openColorPicker' });
    } catch (error) {
      console.error('Error opening color picker:', error);
      showToast('Failed to open color picker', 'error');
    }
  }

  // Setup event listeners
  function setupEventListeners() {
    // Main buttons
    pickColorBtn.addEventListener('click', openColorPicker);
    clearAllBtn.addEventListener('click', clearAllColors);
    undoBtn.addEventListener('click', undo);

    // Settings menu
    settingsBtn.addEventListener('click', toggleSettings);
    settingsLoginBtn.addEventListener('click', showAuthSection);
    settingsLogoutBtn.addEventListener('click', handleLogout);
    settingsSyncBtn.addEventListener('click', handleSync);

    // Format options
    formatHex.addEventListener('click', () => setFormat('hex'));
    formatRgb.addEventListener('click', () => setFormat('rgb'));
    formatHsl.addEventListener('click', () => setFormat('hsl'));

    // Export
    exportJson.addEventListener('click', exportToJSON);
    exportCss.addEventListener('click', exportToCSS);
    exportCsv.addEventListener('click', exportToCSV);

    // Import
    importBtn.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', handleImport);

    // Search
    searchInput.addEventListener('input', (e) => {
      filterColors(e.target.value);
      clearSearchBtn.classList.toggle('hidden', !e.target.value);
    });
    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      filterColors('');
      clearSearchBtn.classList.add('hidden');
    });

    // Auth section
    cancelAuthBtn.addEventListener('click', hideAuthSection);
    googleLoginBtn.addEventListener('click', handleGoogleLogin);
    githubLoginBtn.addEventListener('click', showGithubTokenForm);
    githubConnectBtn.addEventListener('click', handleGithubLogin);
    backFromGithubBtn.addEventListener('click', showProviderSelection);

    // GitHub token input enter key
    githubTokenInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        handleGithubLogin();
      }
    });

    // Modal
    closeModalBtn.addEventListener('click', closeColorModal);
    document.querySelectorAll('.copy-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        copyFromModal(e.target.dataset.format);
      });
    });

    // Close modal on outside click
    colorModal.addEventListener('click', (e) => {
      if (e.target === colorModal) {
        closeColorModal();
      }
    });

    // Close settings when clicking outside
    document.addEventListener('click', (e) => {
      if (settingsOpen && !e.target.closest('.settings-menu')) {
        toggleSettings();
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Ctrl+Z for undo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        undo();
      }
      // Escape to close modal
      if (e.key === 'Escape') {
        closeColorModal();
        if (settingsOpen) toggleSettings();
      }
    });
  }
})();
