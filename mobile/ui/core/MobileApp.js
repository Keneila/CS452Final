/* The phone app's stand-in for the website's AppPresenter: AppHost (the shared presenters' "app")
   plus the phone's own file saving (share sheet) and clipboard. See AppHost.js. */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { AppHost } from './AppHost';

export { el } from './AppHost';

export class MobileApp extends AppHost {
  /** Writes the file to the app's cache and opens the share sheet, so the person chooses where it goes. */
  async saveFile(name, text) {
    const file = new File(Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    await file.write(text);
    if (!(await Sharing.isAvailableAsync())) { await this.toast('Sharing isn\'t available on this phone.'); return false; }
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your data', UTI: 'public.json' });
    return true;
  }

  async copyText(text) {
    try { return await Clipboard.setStringAsync(text); } catch (e) { return false; }
  }
}
