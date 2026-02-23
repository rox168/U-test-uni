
import { Test } from '../types';

declare const google: any;

/**
 * El CLIENT_ID es necesario para la autenticación con Google.
 * Se intenta obtener de process.env.GOOGLE_CLIENT_ID o se usa un placeholder.
 * Para producción, este valor debe ser reemplazado por uno real de la consola de Google.
 */
const CLIENT_ID = (process.env as any).GOOGLE_CLIENT_ID || '1049386470381-v68m8o37l2hghj66t1v3p7q9o0a4v6k1.apps.googleusercontent.com'; // Ejemplo de estructura
const SCOPES = 'https://www.googleapis.com/auth/drive.file';
const BACKUP_FILENAME = 'multitest_backup.json';

export const googleDriveService = {
  accessToken: null as string | null,

  async requestToken(): Promise<string> {
    // Si el ID sigue siendo el placeholder por defecto, avisamos en consola pero permitimos intentar
    if (CLIENT_ID.includes('YOUR_GOOGLE_CLIENT_ID')) {
      console.warn('Google Drive Sync: No se ha detectado un GOOGLE_CLIENT_ID válido.');
    }

    return new Promise((resolve, reject) => {
      try {
        if (typeof google === 'undefined') {
          reject(new Error('La librería de Google no se ha cargado correctamente.'));
          return;
        }

        const client = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: (response: any) => {
            if (response.error) {
              reject(response);
              return;
            }
            this.accessToken = response.access_token;
            resolve(response.access_token);
          },
        });
        client.requestAccessToken();
      } catch (err) {
        reject(err);
      }
    });
  },

  async findBackupFile(token: string): Promise<string | null> {
    try {
      const query = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`);
      const response = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id)`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error("Error buscando archivo en Drive:", errorData);
        return null;
      }

      const data = await response.json();
      return data.files && data.files.length > 0 ? data.files[0].id : null;
    } catch (e) {
      console.error("Excepción al buscar backup en Drive:", e);
      return null;
    }
  },

  async downloadBackup(fileId: string, token: string): Promise<Test[]> {
    try {
      const response = await fetch(
        `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      if (!response.ok) return [];
      return await response.json();
    } catch (e) {
      console.error("Error descargando backup:", e);
      return [];
    }
  },

  async uploadBackup(tests: Test[], token: string): Promise<void> {
    const fileId = await this.findBackupFile(token);
    const metadata = {
      name: BACKUP_FILENAME,
      mimeType: 'application/json',
    };
    const fileContent = JSON.stringify(tests);
    const boundary = '-------314159265358979323846';

    let url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    let method = 'POST';

    if (fileId) {
      url = `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`;
      method = 'PATCH';
    }

    const multipartBody = 
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      `${fileContent}\r\n` +
      `--${boundary}--`;

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error en la subida a Drive: ${errorText}`);
    }
  }
};
