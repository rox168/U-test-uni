
import { Test } from '../types';

declare const msal: any;

// ID genérico para Microsoft (debe ser configurado en Azure portal)
const MS_CLIENT_ID = '00000000-0000-0000-0000-000000000000'; 
const BACKUP_FILENAME = 'multitest_backup.json';

const msalConfig = {
  auth: {
    clientId: MS_CLIENT_ID,
    authority: "https://login.microsoftonline.com/common",
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: "localStorage",
    storeAuthStateInCookie: true,
  }
};

let msalInstance: any = null;

export const oneDriveService = {
  async init() {
    if (!msalInstance && typeof msal !== 'undefined') {
      try {
        msalInstance = new msal.PublicClientApplication(msalConfig);
      } catch (e) {
        console.error("Error al inicializar MSAL:", e);
      }
    }
  },

  async requestToken(): Promise<{token: string, email: string}> {
    await this.init();
    if (!msalInstance) throw new Error('Microsoft Library no cargada');
    
    try {
      const loginRequest = {
        scopes: ["User.Read", "Files.ReadWrite.AppFolder"]
      };
      const result = await msalInstance.loginPopup(loginRequest);
      return {
        token: result.accessToken,
        email: result.account.username
      };
    } catch (err) {
      console.error("Microsoft Login Error:", err);
      throw err;
    }
  },

  async logout() {
    await this.init();
    if (msalInstance) {
      const accounts = msalInstance.getAllAccounts();
      if (accounts.length > 0) {
        // Limpiar caché local y forzar cierre en servidor
        localStorage.clear(); 
        await msalInstance.logoutPopup({
          account: accounts[0],
          postLogoutRedirectUri: window.location.origin
        });
      }
    }
  },

  async downloadBackup(token: string): Promise<Test[]> {
    try {
      const response = await fetch(
        `https://graph.microsoft.com/v1.0/me/drive/special/approot:/${BACKUP_FILENAME}:/content`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      if (response.status === 404) return [];
      if (!response.ok) throw new Error('Error al descargar de OneDrive');
      
      return await response.json();
    } catch (e) {
      console.error("OneDrive Download Error:", e);
      return [];
    }
  },

  async uploadBackup(tests: Test[], token: string): Promise<void> {
    try {
      const fileContent = JSON.stringify(tests);
      const response = await fetch(
        `https://graph.microsoft.com/v1.0/me/drive/special/approot:/${BACKUP_FILENAME}:/content`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: fileContent
        }
      );

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`OneDrive Upload Error: ${err}`);
      }
    } catch (e) {
      console.error("OneDrive Sync Exception:", e);
      throw e;
    }
  }
};
