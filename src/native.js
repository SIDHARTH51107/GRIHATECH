// Bridges Android features into the web app (bundled only into the Android build).
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { App } from '@capacitor/app';

if (Capacitor.isNativePlatform()) {
  window.NativeBridge = {
    async shareFile(filename, base64, mime, title) {
      const safe = filename.replace(/[\\/:*?"<>|]+/g, '-');
      const res = await Filesystem.writeFile({ path: safe, data: base64, directory: Directory.Cache, recursive: true });
      try { await Share.share({ title: title || safe, files: [res.uri], dialogTitle: 'Send ' + safe }); }
      catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; }
    }
  };
  App.addListener('backButton', () => {
    if (!(window.__onBack && window.__onBack())) App.exitApp();
  });
}
