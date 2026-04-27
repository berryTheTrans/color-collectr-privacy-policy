// Color Collector - Unified Authentication & Cloud Storage
// Supports both GitHub Gist and Google Drive

class ColorCollectorAuth {
  constructor() {
    this.GITHUB_API_URL = 'https://api.github.com';
    this.GOOGLE_API_URL = 'https://www.googleapis.com';
    this.AUTH_KEY = 'colorCollector_auth';
    this.GIST_FILENAME = 'color-collector-data.json';
    this.GOOGLE_FILE_NAME = 'color-collector-data.json';
  }

  // Check if user is logged in
  async isLoggedIn() {
    const auth = await chrome.storage.local.get([this.AUTH_KEY]);
    return auth[this.AUTH_KEY] && auth[this.AUTH_KEY].token;
  }

  // Get stored auth data
  async getAuthData() {
    const auth = await chrome.storage.local.get([this.AUTH_KEY]);
    return auth[this.AUTH_KEY] || null;
  }

  // Get provider type
  async getProvider() {
    const authData = await this.getAuthData();
    return authData ? authData.provider : null;
  }

  // ==================== GITHUB AUTH ====================

  // Login with GitHub Personal Access Token
  async loginWithGitHub(token) {
    try {
      // Verify token by making a test API call
      const response = await fetch(`${this.GITHUB_API_URL}/user`, {
        headers: {
          'Authorization': `token ${token}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!response.ok) {
        throw new Error('Invalid token');
      }

      const user = await response.json();

      // Store auth data
      const authData = {
        provider: 'github',
        token: token,
        username: user.login,
        avatar: user.avatar_url,
        loggedInAt: Date.now()
      };

      await chrome.storage.local.set({ [this.AUTH_KEY]: authData });

      // Try to load existing colors from Gist
      await this.loadColorsFromGitHub();

      return authData;
    } catch (error) {
      console.error('GitHub login error:', error);
      throw error;
    }
  }

  // Get or create Gist for color storage
  async getOrCreateGist() {
    const authData = await this.getAuthData();
    if (!authData || authData.provider !== 'github') throw new Error('Not logged in to GitHub');

    // Check if we already have a gist ID stored
    const stored = await chrome.storage.local.get(['gistId']);
    if (stored.gistId) {
      console.log('[Auth] Using stored gistId:', stored.gistId);
      return stored.gistId;
    }

    // Search for existing gist
    console.log('[Auth] Searching for existing gist...');
    const response = await fetch(`${this.GITHUB_API_URL}/gists?per_page=100`, {
      headers: {
        'Authorization': `token ${authData.token}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('[Auth] Failed to fetch gists:', error);
      throw new Error('Failed to fetch gists');
    }

    const gists = await response.json();
    console.log('[Auth] Found', gists.length, 'gists');

    const existingGist = gists.find(gist =>
      gist.files && gist.files[this.GIST_FILENAME]
    );

    if (existingGist) {
      console.log('[Auth] Found existing gist:', existingGist.id);
      await chrome.storage.local.set({ gistId: existingGist.id });
      return existingGist.id;
    }

    console.log('[Auth] No existing gist found, creating new one...');

    // Create new gist
    const createResponse = await fetch(`${this.GITHUB_API_URL}/gists`, {
      method: 'POST',
      headers: {
        'Authorization': `token ${authData.token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        description: 'Color Collector - Saved Colors',
        public: false,
        files: {
          [this.GIST_FILENAME]: {
            content: JSON.stringify({ colors: [], createdAt: Date.now() })
          }
        }
      })
    });

    const newGist = await createResponse.json();
    await chrome.storage.local.set({ gistId: newGist.id });
    return newGist.id;
  }

  // Save colors to GitHub Gist
  async saveColorsToGitHub(colors) {
    try {
      const authData = await this.getAuthData();
      if (!authData || authData.provider !== 'github') return false;

      const gistId = await this.getOrCreateGist();

      const response = await fetch(`${this.GITHUB_API_URL}/gists/${gistId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `token ${authData.token}`,
          'Accept': 'application/vnd.github.v3+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          files: {
            [this.GIST_FILENAME]: {
              content: JSON.stringify({
                colors: colors,
                updatedAt: Date.now()
              })
            }
          }
        })
      });

      return response.ok;
    } catch (error) {
      console.error('Error saving to GitHub:', error);
      return false;
    }
  }

  // Load colors from GitHub Gist
  async loadColorsFromGitHub() {
    try {
      const authData = await this.getAuthData();
      if (!authData || authData.provider !== 'github') return null;

      const gistId = await this.getOrCreateGist();
      console.log('[Auth] Loading colors from gist:', gistId);

      const response = await fetch(`${this.GITHUB_API_URL}/gists/${gistId}`, {
        headers: {
          'Authorization': `token ${authData.token}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!response.ok) {
        console.error('[Auth] Failed to load gist:', response.status);
        return null;
      }

      const gist = await response.json();
      const file = gist.files[this.GIST_FILENAME];

      if (!file) {
        console.error('[Auth] Gist file not found:', this.GIST_FILENAME);
        return null;
      }

      if (file && file.content) {
        const data = JSON.parse(file.content);
        await chrome.storage.local.set({ collectedColors: data.colors });
        return data.colors;
      }
      return null;
    } catch (error) {
      console.error('Error loading from GitHub:', error);
      return null;
    }
  }

  // ==================== GOOGLE DRIVE AUTH ====================

  // Login with Google using Chrome Identity API
  async loginWithGoogle() {
    try {
      console.log('[Auth] Starting Google login...');

      // Use Chrome's identity API for Google OAuth
      const token = await new Promise((resolve, reject) => {
        chrome.identity.getAuthToken({ interactive: true }, (token) => {
          if (chrome.runtime.lastError) {
            console.error('[Auth] getAuthToken error:', chrome.runtime.lastError);
            reject(new Error(chrome.runtime.lastError.message));
          } else if (!token) {
            reject(new Error('No token received'));
          } else {
            console.log('[Auth] Got token successfully');
            resolve(token);
          }
        });
      });

      // Get user info
      console.log('[Auth] Fetching user info...');
      const response = await fetch(`${this.GOOGLE_API_URL}/oauth2/v2/userinfo`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[Auth] User info error:', errorText);
        throw new Error(`Failed to get user info: ${response.status}`);
      }

      const user = await response.json();
      console.log('[Auth] Got user info:', user.email);

      // Store auth data
      const authData = {
        provider: 'google',
        token: token,
        username: user.name || user.email,
        email: user.email,
        avatar: user.picture,
        loggedInAt: Date.now()
      };

      await chrome.storage.local.set({ [this.AUTH_KEY]: authData });
      console.log('[Auth] Google login successful');

      // Try to load existing colors from Drive
      await this.loadColorsFromGoogleDrive();

      return authData;
    } catch (error) {
      console.error('[Auth] Google login error:', error);

      // Check for specific error types
      if (error.message.includes('not allowed')) {
        throw new Error('Google login is not configured. Please use GitHub instead, or the extension developer needs to set up Google OAuth.');
      }
      if (error.message.includes('access_denied')) {
        throw new Error('You denied permission. Please try again and allow access.');
      }
      if (error.message.includes('invalid_client')) {
        throw new Error('Google OAuth not configured. Please use GitHub login instead.');
      }

      throw error;
    }
  }

  // Find or create color file in Google Drive
  async getOrCreateDriveFile() {
    const authData = await this.getAuthData();
    if (!authData || authData.provider !== 'google') throw new Error('Not logged in to Google');

    // Check if we have a file ID stored
    const stored = await chrome.storage.local.get(['driveFileId']);
    if (stored.driveFileId) {
      return stored.driveFileId;
    }

    // Search for existing file
    const searchResponse = await fetch(
      `${this.GOOGLE_API_URL}/drive/v3/files?q=name='${this.GOOGLE_FILE_NAME}' and mimeType='application/json'&spaces=drive`,
      {
        headers: { 'Authorization': `Bearer ${authData.token}` }
      }
    );

    const searchResult = await searchResponse.json();

    if (searchResult.files && searchResult.files.length > 0) {
      await chrome.storage.local.set({ driveFileId: searchResult.files[0].id });
      return searchResult.files[0].id;
    }

    // Create new file
    const metadata = {
      name: this.GOOGLE_FILE_NAME,
      mimeType: 'application/json'
    };

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', new Blob([JSON.stringify({ colors: [], createdAt: Date.now() })], { type: 'application/json' }));

    const createResponse = await fetch(
      `${this.GOOGLE_API_URL}/upload/drive/v3/files?uploadType=multipart`,
      {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authData.token}` },
        body: form
      }
    );

    const newFile = await createResponse.json();
    await chrome.storage.local.set({ driveFileId: newFile.id });
    return newFile.id;
  }

  // Save colors to Google Drive
  async saveColorsToGoogleDrive(colors) {
    try {
      const authData = await this.getAuthData();
      if (!authData || authData.provider !== 'google') return false;

      const fileId = await this.getOrCreateDriveFile();

      const response = await fetch(
        `${this.GOOGLE_API_URL}/upload/drive/v3/files/${fileId}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${authData.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            colors: colors,
            updatedAt: Date.now()
          })
        }
      );

      return response.ok;
    } catch (error) {
      console.error('Error saving to Google Drive:', error);
      return false;
    }
  }

  // Load colors from Google Drive
  async loadColorsFromGoogleDrive() {
    try {
      const authData = await this.getAuthData();
      if (!authData || authData.provider !== 'google') return null;

      const fileId = await this.getOrCreateDriveFile();

      const response = await fetch(
        `${this.GOOGLE_API_URL}/drive/v3/files/${fileId}?alt=media`,
        {
          headers: { 'Authorization': `Bearer ${authData.token}` }
        }
      );

      if (!response.ok) return null;

      const data = await response.json();
      await chrome.storage.local.set({ collectedColors: data.colors });
      return data.colors;
    } catch (error) {
      console.error('Error loading from Google Drive:', error);
      return null;
    }
  }

  // ==================== UNIFIED METHODS ====================

  // Save colors to current provider
  async saveColorsToCloud(colors) {
    const provider = await this.getProvider();

    if (provider === 'github') {
      return await this.saveColorsToGitHub(colors);
    } else if (provider === 'google') {
      return await this.saveColorsToGoogleDrive(colors);
    }

    return false;
  }

  // Load colors from current provider
  async loadColorsFromCloud() {
    const provider = await this.getProvider();

    if (provider === 'github') {
      return await this.loadColorsFromGitHub();
    } else if (provider === 'google') {
      return await this.loadColorsFromGoogleDrive();
    }

    return null;
  }

  // Logout
  async logout() {
    const authData = await this.getAuthData();

    if (authData && authData.provider === 'google') {
      // Remove Google token
      try {
        await new Promise((resolve) => {
          chrome.identity.removeCachedAuthToken({ token: authData.token }, resolve);
        });
      } catch (e) {
        console.log('Error removing Google token:', e);
      }
    }

    await chrome.storage.local.remove([this.AUTH_KEY, 'gistId', 'driveFileId']);
  }

  // Sync local colors to cloud
  async syncToCloud() {
    const result = await chrome.storage.local.get(['collectedColors']);
    const colors = result.collectedColors || [];
    return await this.saveColorsToCloud(colors);
  }
}

// Export for use in other scripts
window.ColorCollectorAuth = ColorCollectorAuth;
