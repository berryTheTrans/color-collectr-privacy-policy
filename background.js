// Color Collector Extension - Background Service Worker

const GITHUB_API_URL = 'https://api.github.com';
const GIST_FILENAME = 'color-collector-data.json';
const AUTH_KEY = 'colorCollector_auth';

// Handle installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // Initialize storage with empty colors array
    chrome.storage.local.set({ collectedColors: [] });
    console.log('Color Collector extension installed');
  }
});

// Listen for storage changes to sync to cloud
chrome.storage.onChanged.addListener(async (changes, namespace) => {
  if (namespace === 'local' && changes.collectedColors) {
    const newColors = changes.collectedColors.newValue || [];
    const oldColors = changes.collectedColors.oldValue || [];

    console.log('[Background] Colors changed:', oldColors.length, '->', newColors.length);

    // Only sync if colors were added (not cleared)
    if (newColors.length >= oldColors.length) {
      await syncColorsToCloud(newColors);
    } else {
      console.log('[Background] Colors were cleared, skipping cloud sync');
    }
  }
});

// Sync colors to cloud (GitHub Gist)
async function syncColorsToCloud(colors) {
  try {
    // Check if logged in
    const auth = await chrome.storage.local.get([AUTH_KEY]);
    const authData = auth[AUTH_KEY];

    if (!authData || authData.provider !== 'github') {
      console.log('[Background] Not logged in to GitHub, skipping sync');
      return;
    }

    console.log('[Background] Syncing', colors.length, 'colors to GitHub...');

    // Get or create gist
    const gistId = await getOrCreateGist(authData.token);
    if (!gistId) {
      console.error('[Background] Could not get or create gist');
      return;
    }

    // Update gist
    const response = await fetch(`${GITHUB_API_URL}/gists/${gistId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `token ${authData.token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify({
              colors: colors,
              updatedAt: Date.now()
            })
          }
        }
      })
    });

    if (response.ok) {
      console.log('[Background] Colors synced to cloud successfully');
    } else {
      const error = await response.text();
      console.error('[Background] Failed to sync:', error);
    }
  } catch (error) {
    console.error('[Background] Sync error:', error);
  }
}

// Get or create Gist for color storage
async function getOrCreateGist(token) {
  try {
    // Check if we already have a gist ID stored
    const stored = await chrome.storage.local.get(['gistId']);
    if (stored.gistId) {
      return stored.gistId;
    }

    // Search for existing gist
    console.log('[Background] Searching for existing gist...');
    const response = await fetch(`${GITHUB_API_URL}/gists?per_page=100`, {
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    if (!response.ok) {
      console.error('[Background] Failed to fetch gists');
      return null;
    }

    const gists = await response.json();
    const existingGist = gists.find(gist =>
      gist.files && gist.files[GIST_FILENAME]
    );

    if (existingGist) {
      console.log('[Background] Found existing gist:', existingGist.id);
      await chrome.storage.local.set({ gistId: existingGist.id });
      return existingGist.id;
    }

    // Create new gist
    console.log('[Background] Creating new gist...');
    const createResponse = await fetch(`${GITHUB_API_URL}/gists`, {
      method: 'POST',
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        description: 'Color Collector - Saved Colors',
        public: false,
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify({ colors: [], createdAt: Date.now() })
          }
        }
      })
    });

    const newGist = await createResponse.json();
    await chrome.storage.local.set({ gistId: newGist.id });
    console.log('[Background] Created new gist:', newGist.id);
    return newGist.id;
  } catch (error) {
    console.error('[Background] Error getting/creating gist:', error);
    return null;
  }
}

// Handle messages from popup and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'openColorPicker') {
    openEyeDropper(sendResponse);
    return true; // Keep message channel open for async response
  }

  if (message.action === 'colorCaptured') {
    saveColor(message.color);
    sendResponse({ success: true });
    return false;
  }
});

// Open EyeDropper in the active tab
async function openEyeDropper(sendResponse) {
  try {
    // Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      sendResponse({ success: false, error: 'No active tab found' });
      return;
    }

    // Inject and execute the EyeDropper script
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: async () => {
        try {
          if (!window.EyeDropper) {
            return { success: false, error: 'EyeDropper API not supported' };
          }

          const eyeDropper = new EyeDropper();
          const result = await eyeDropper.open();

          if (result && result.sRGBHex) {
            // Save the color directly from content script
            await chrome.storage.local.get(['collectedColors']).then(async (data) => {
              let colors = data.collectedColors || [];
              colors.unshift(result.sRGBHex.toLowerCase());
              if (colors.length > 100) {
                colors = colors.slice(0, 100);
              }
              await chrome.storage.local.set({ collectedColors: colors });
            });

            return { success: true, color: result.sRGBHex };
          }

          return { success: false, error: 'No color selected' };
        } catch (error) {
          if (error.name === 'AbortError') {
            return { success: false, error: 'Color picker cancelled' };
          }
          return { success: false, error: error.message };
        }
      }
    });

    const result = results[0]?.result;

    if (result?.success) {
      // Show notification
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'Color Captured!',
        message: `Added ${result.color.toUpperCase()} to your collection`
      });
    }

    sendResponse(result || { success: false, error: 'Script execution failed' });
  } catch (error) {
    console.error('Error opening EyeDropper:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Save color to storage
async function saveColor(color) {
  try {
    const result = await chrome.storage.local.get(['collectedColors']);
    let colors = result.collectedColors || [];

    // Add new color at the beginning
    colors.unshift(color.toLowerCase());

    // Limit to 100 colors
    if (colors.length > 100) {
      colors = colors.slice(0, 100);
    }

    await chrome.storage.local.set({ collectedColors: colors });

    // Show notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Color Captured!',
      message: `Added ${color.toUpperCase()} to your collection`
    });
  } catch (error) {
    console.error('Error saving color:', error);
  }
}

// Handle keyboard shortcuts
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open_color_picker') {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: async () => {
            try {
              if (!window.EyeDropper) {
                alert('EyeDropper API not supported in this browser');
                return;
              }

              const eyeDropper = new EyeDropper();
              const result = await eyeDropper.open();

              if (result && result.sRGBHex) {
                await chrome.storage.local.get(['collectedColors']).then(async (data) => {
                  let colors = data.collectedColors || [];
                  colors.unshift(result.sRGBHex.toLowerCase());
                  if (colors.length > 100) {
                    colors = colors.slice(0, 100);
                  }
                  await chrome.storage.local.set({ collectedColors: colors });
                });
              }
            } catch (error) {
              if (error.name !== 'AbortError') {
                console.error('EyeDropper error:', error);
              }
            }
          }
        });
      }
    } catch (error) {
      console.error('Error executing color picker shortcut:', error);
    }
  }
});
