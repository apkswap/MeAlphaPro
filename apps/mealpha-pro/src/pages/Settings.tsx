import { useEffect, useRef, useState } from 'react';
import { Loader2, Download, Upload, CheckCircle2, Camera, Cloud, Plus, Trash2, Maximize2, Minimize2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { useStore, Settings } from '../lib/store';
import { Panel, PageHeader } from '../components/ui-bits';
import { getSnapshot, loadAll } from '../lib/localDb';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { parseRates } from '../lib/analytics';

const AVATARS = ['α', '🌟', '🚀', '🦊', '🐼', '🐺', '🦁', '🦉', '🎯', '💎', '🌙', '🔥'];
const COLORS = ['#168be5', '#00b8d4', '#1261a0', '#10b981', '#f59e0b', '#ef4444', '#64748b'];
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;
type CurrencyRateDraft = { from: string; to: string; rate: string };
const toRateDrafts = (value: string, baseCurrency: string): CurrencyRateDraft[] =>
  parseRates(value, baseCurrency).map((pair) => ({ ...pair, rate: String(pair.rate) }));
const THEMES = [{ id: 'coral', fa: 'مرجانی', en: 'Coral', color: '#F36B5B' }, { id: 'violet', fa: 'بنفش', en: 'Violet', color: '#8b5cf6' }, { id: 'blue', fa: 'آبی', en: 'Blue', color: '#279be8' }, { id: 'green', fa: 'سبز', en: 'Green', color: '#2aa876' }, { id: 'cyan', fa: 'فیروزه‌ای', en: 'Cyan', color: '#06b6d4' }, { id: 'orange', fa: 'نارنجی', en: 'Orange', color: '#f28a35' }, { id: 'pink', fa: 'صورتی', en: 'Pink', color: '#ec4899' }] as const;

export default function SettingsPage() {
  const { t, settings, setLocalSettings } = useStore();
  const [s, setS] = useState<Settings>(settings);
  const [currencyPairs, setCurrencyPairs] = useState<CurrencyRateDraft[]>(() => toRateDrafts(settings.exchangeRates, settings.currency));
  useEffect(() => setS(settings), [settings]);
  useEffect(() => setCurrencyPairs(toRateDrafts(settings.exchangeRates, settings.currency)), [settings.exchangeRates, settings.currency]);
  const [busy, setBusy] = useState(false);
  const [dropboxBusy, setDropboxBusy] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenBusy, setFullscreenBusy] = useState(false);
  const desktopFullscreenAvailable = typeof window !== 'undefined' &&
    typeof window.mealphaDesktop?.getFullscreen === 'function' &&
    typeof window.mealphaDesktop?.setFullscreen === 'function';
  useEffect(() => {
    const desktop = window.mealphaDesktop;
    if (!desktop?.getFullscreen) return;
    let active = true;
    void desktop.getFullscreen()
      .then((value) => { if (active) setFullscreen(Boolean(value)); })
      .catch((error) => console.warn('Could not read desktop fullscreen state:', error));
    return () => { active = false; };
  }, []);

  const importInputRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!s.currency.trim()) return toast.error(t('currency'));
    const invalidPair = currencyPairs.find((pair) => {
      const rateText = pair.rate.trim();
      const rate = rateText === '' ? NaN : Number(rateText);
      return !/^[A-Z]{3,8}$/.test(pair.from.trim().toUpperCase()) ||
        !/^[A-Z]{3,8}$/.test(pair.to.trim().toUpperCase()) ||
        pair.from.trim().toUpperCase() === pair.to.trim().toUpperCase() ||
        rateText === '' || !Number.isFinite(rate) || rate <= 0;
    });
    if (invalidPair) return toast.error(fa ? 'کد دو ارز باید معتبر و متفاوت باشد و نرخ بیشتر از صفر باشد.' : 'Enter valid, different currency codes and a rate greater than zero.');
    const pairKeys = currencyPairs.map((pair) => [pair.from.trim().toUpperCase(), pair.to.trim().toUpperCase()].sort().join(':'));
    if (new Set(pairKeys).size !== pairKeys.length) return toast.error(fa ? 'برای هر جفت ارز فقط یک نرخ ثبت کنید.' : 'Only one rate may be entered for each currency pair.');
    const exchangeRates = currencyPairs.map((pair) => `${pair.from.trim().toUpperCase()}/${pair.to.trim().toUpperCase()}=${pair.rate}`).join('\n');
    setBusy(true);
    try {
      const next = { ...s, currency: s.currency.trim().toUpperCase(), exchangeRates };
      const saved = await setLocalSettings(next);
      if (saved) { setS(next); toast.success(t('saved')); }
    } catch { toast.error(t('error')); }
    finally { setBusy(false); }
  };

  const saveProfile = async () => {
    setBusy(true);
    try {
      const next = { ...settings, ...s };
      const saved = await setLocalSettings(next);
      if (!saved) return;
      const persisted = await loadAll();
      const profileKeys: (keyof Settings)[] = ['displayName', 'username', 'bio', 'avatarEmoji', 'avatarColor', 'avatarDataUrl', 'coverDataUrl'];
      const mismatch = profileKeys.some((key) => (persisted.settings as Settings | null)?.[key] !== next[key]);
      if (mismatch) throw new Error(fa ? 'ذخیره پروفایل تأیید نشد؛ دوباره تلاش کنید.' : 'Profile persistence could not be verified. Please try again.');
      setS(next);
      toast.success(fa ? 'پروفایل ذخیره و بررسی شد.' : 'Profile saved and verified.');
    } catch (error) {
      console.error('Profile save failed:', error);
      toast.error(error instanceof Error ? error.message : t('error'));
    } finally {
      setBusy(false);
    }
  };



  const toggleFullscreen = async () => {
    const desktop = window.mealphaDesktop;
    if (!desktop?.setFullscreen || fullscreenBusy) return;
    setFullscreenBusy(true);
    try {
      const next = await desktop.setFullscreen(!fullscreen);
      setFullscreen(Boolean(next));
    } catch (error) {
      console.error('Fullscreen toggle failed:', error);
      toast.error(settings.language === 'fa' ? 'تغییر حالت تمام‌صفحه انجام نشد.' : 'Could not change fullscreen mode.');
    } finally {
      setFullscreenBusy(false);
    }
  };

  const saveDropboxSettings = async () => {
    setDropboxBusy(true);
    try {
      const next = { ...settings, ...s, dropboxAppKey: (s.dropboxAppKey || '').trim() };
      const ok = await setLocalSettings(next);
      if (!ok) throw new Error(fa ? 'ذخیره تنظیمات Dropbox ناموفق بود.' : 'Dropbox settings save failed.');
      const persisted = await loadAll();
      if ((persisted.settings as Settings | null)?.dropboxAppKey !== next.dropboxAppKey) {
        throw new Error(fa ? 'ذخیره App Key تأیید نشد.' : 'Dropbox App Key persistence could not be verified.');
      }
      setS(next);
      toast.success(fa ? 'تنظیمات Dropbox ذخیره و بررسی شد.' : 'Dropbox settings saved and verified.');
    } catch (error) {
      console.error('Dropbox settings save failed:', error);
      toast.error(error instanceof Error ? error.message : t('error'));
    } finally { setDropboxBusy(false); }
  };

  const uploadImage = (file: File | undefined, field: 'avatarDataUrl' | 'coverDataUrl') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error(settings.language === 'fa' ? 'فقط فایل تصویری انتخاب کنید.' : 'Choose an image file.');
    if (file.size > 5 * 1024 * 1024) return toast.error(settings.language === 'fa' ? 'حجم تصویر نباید بیشتر از ۵ مگابایت باشد.' : 'Image must be 5 MB or smaller.');
    const reader = new FileReader();
    reader.onload = () => set(field, String(reader.result));
    reader.onerror = () => toast.error(t('error'));
    reader.readAsDataURL(file);
  };

  const uploadAvatar = (file?: File) => uploadImage(file, 'avatarDataUrl');
  const uploadCover = (file?: File) => uploadImage(file, 'coverDataUrl');

  const exportBackup = async () => {
    try {
      const snapshot = await getSnapshot();
      const json = JSON.stringify(snapshot, null, 2);
      const fileName = `mealpha-pro-backup-${new Date().toISOString().slice(0,10)}.json`;

      if (Capacitor.isNativePlatform()) {
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: json,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        });
        await Share.share({
          title: fa ? 'پشتیبان MeAlpha Pro' : 'MeAlpha Pro backup',
          text: fa ? 'فایل پشتیبان اطلاعات MeAlpha Pro' : 'MeAlpha Pro data backup',
          files: [saved.uri],
          dialogTitle: fa ? 'ذخیره یا ارسال فایل پشتیبان' : 'Save or share backup'
        });
        toast.success(fa ? 'فایل پشتیبان آماده شد.' : 'Backup file is ready.');
        return;
      }

      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast.success(fa ? 'دانلود فایل پشتیبان آغاز شد.' : 'Backup download started.');
    } catch (error) {
      console.error('Backup export failed:', error);
      toast.error(error instanceof Error ? error.message : (fa ? 'ساخت فایل پشتیبان ناموفق بود.' : 'Could not create the backup file.'));
    }
  };
  const redirectUri = () => 'http://localhost:4173/oauth/dropbox/callback';

  const pollDropboxCallback = async (state: string) => {
    const deadline = Date.now() + 5 * 60 * 1000;
    while (Date.now() < deadline) {
      const response = await fetch(`http://localhost:4173/oauth/dropbox/result?state=${encodeURIComponent(state)}`);
      if (!response.ok) throw new Error(`Dropbox callback listener unavailable (${response.status}). Restart MeAlpha and try again.`);
      const result = await response.json();
      if (result.status === 'complete') return result as { status: 'complete'; code?: string; error?: string; error_description?: string; state: string };
      await new Promise(resolve => window.setTimeout(resolve, 1000));
    }
    throw new Error('Dropbox sign-in timed out. Please try again.');
  };

  const connectDropbox = async () => {
    const appKey = (s.dropboxAppKey || '').trim();
    if (!appKey) return toast.error(fa ? 'ابتدا App Key دراپ‌باکس را وارد کنید.' : 'Enter your Dropbox App Key first.');
    setDropboxBusy(true);
    const isAndroid = Capacitor.getPlatform() === 'android';
    const oauthRedirectUri = isAndroid
      ? 'https://apkswap.github.io/MeAlphaPro/oauth/dropbox/callback/'
      : redirectUri();
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(48));
      const verifier = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      const stateBytes = crypto.getRandomValues(new Uint8Array(16));
      const state = Array.from(stateBytes, b => b.toString(16).padStart(2, '0')).join('');
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      const params = new URLSearchParams({
        client_id: appKey, response_type: 'code', token_access_type: 'offline',
        code_challenge: challenge, code_challenge_method: 'S256',
        redirect_uri: oauthRedirectUri, state
      });

      if (isAndroid) {
        // Persist the PKCE transaction because Android may recreate the WebView
        // while the user is authenticating in the external browser.
        localStorage.setItem('mealpha.dropbox.pending', JSON.stringify({
          appKey, verifier, state, createdAt: Date.now()
        }));
        await Browser.open({ url: 'https://www.dropbox.com/oauth2/authorize?' + params.toString() });
        toast.info(fa ? 'ورود Dropbox را در مرورگر کامل کنید و به برنامه برگردید.' : 'Complete Dropbox sign-in in your browser, then return to MeAlpha Pro.');
        return;
      }

      if (!window.mealphaDesktop?.openExternal) {
        throw new Error('Dropbox desktop sign-in is unavailable. Please install the latest Windows build.');
      }
      sessionStorage.setItem('mealpha.dropbox.appKey', appKey);
      sessionStorage.setItem('mealpha.dropbox.verifier', verifier);
      sessionStorage.setItem('mealpha.dropbox.state', state);
      await window.mealphaDesktop.openExternal('https://www.dropbox.com/oauth2/authorize?' + params.toString());
      const callback = await pollDropboxCallback(state);
      if (callback.state !== state) throw new Error('Dropbox sign-in state validation failed.');
      if (callback.error) throw new Error(callback.error_description || callback.error);
      if (!callback.code) throw new Error('Dropbox did not return an authorization code.');

      const body = new URLSearchParams({
        code: callback.code, grant_type: 'authorization_code', client_id: appKey,
        redirect_uri: oauthRedirectUri, code_verifier: verifier
      });
      const response = await fetch('https://api.dropboxapi.com/oauth2/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body
      });
      const token = await response.json();
      if (!response.ok) throw new Error(token.error_description || token.error || 'Dropbox token exchange failed');
      const accountResponse = await fetch('https://api.dropboxapi.com/2/users/get_current_account', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token.access_token, 'Content-Type': 'application/json' }, body: 'null'
      });
      const account = accountResponse.ok ? await accountResponse.json() : null;
      const nextSettings = {
        ...settings, ...s, dropboxAccessToken: token.access_token,
        dropboxRefreshToken: token.refresh_token || s.dropboxRefreshToken || '',
        dropboxExpiresAt: Date.now() + Number(token.expires_in || 14400) * 1000,
        dropboxAccountName: account?.name?.display_name || ''
      };
      const saved = await setLocalSettings(nextSettings);
      if (!saved) throw new Error(fa ? 'ذخیره اطلاعات اتصال Dropbox ناموفق بود.' : 'Could not persist Dropbox connection.');
      const persisted = await loadAll();
      const stored = persisted.settings as Settings | null;
      if (stored?.dropboxRefreshToken !== nextSettings.dropboxRefreshToken || stored?.dropboxAppKey !== appKey) {
        throw new Error(fa ? 'ذخیره اتصال Dropbox تأیید نشد.' : 'Dropbox connection persistence could not be verified.');
      }
      setS(nextSettings);
      sessionStorage.removeItem('mealpha.dropbox.appKey');
      sessionStorage.removeItem('mealpha.dropbox.verifier');
      sessionStorage.removeItem('mealpha.dropbox.state');
      toast.success(fa ? 'حساب Dropbox متصل شد.' : 'Dropbox connected.');
    } catch (error) {
      localStorage.removeItem('mealpha.dropbox.pending');
      sessionStorage.removeItem('mealpha.dropbox.appKey');
      sessionStorage.removeItem('mealpha.dropbox.verifier');
      sessionStorage.removeItem('mealpha.dropbox.state');
      toast.error(error instanceof Error ? error.message : t('error'));
    } finally {
      setDropboxBusy(false);
    }
  };

  const syncDropbox = async () => {
    setDropboxBusy(true);
    try {
      const appKey = (s.dropboxAppKey || settings.dropboxAppKey || '').trim();
      let accessToken = s.dropboxAccessToken || settings.dropboxAccessToken || '';
      const refreshToken = s.dropboxRefreshToken || settings.dropboxRefreshToken || '';
      if (!appKey || !refreshToken) throw new Error(fa ? 'ابتدا App Key را وارد و Dropbox را متصل کنید.' : 'Enter the App Key and connect Dropbox first.');
      if (!accessToken || Number(s.dropboxExpiresAt || settings.dropboxExpiresAt || 0) < Date.now() + 60000) {
        const response = await fetch('https://api.dropboxapi.com/oauth2/token', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: appKey })
        });
        const token = await response.json();
        if (!response.ok) throw new Error(token.error_description || token.error || 'Dropbox token refresh failed');
        accessToken = token.access_token;
        const refreshed = { ...settings, ...s, dropboxAppKey: appKey, dropboxAccessToken: accessToken, dropboxExpiresAt: Date.now() + Number(token.expires_in || 14400) * 1000 };
        const refreshedSaved = await setLocalSettings(refreshed);
        if (!refreshedSaved) throw new Error(fa ? 'ذخیره توکن تازه‌شده Dropbox ناموفق بود.' : 'Could not save the refreshed Dropbox token.');
        const persisted = await loadAll();
        if ((persisted.settings as Settings | null)?.dropboxAccessToken !== accessToken) throw new Error(fa ? 'ذخیره توکن Dropbox تأیید نشد.' : 'Dropbox token persistence could not be verified.');
        setS(refreshed);
      }
      const path = '/mealpha-pro-sync.json';
      const legacyPath = '/Apps/MeAlphaPro/mealpha-pro-sync.json';
      const downloadAt = (filePath: string) => fetch('https://content.dropboxapi.com/2/files/download', {
        method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Dropbox-API-Arg': JSON.stringify({ path: filePath }) }
      });
      let download = await downloadAt(path);
      // Older builds wrote to this nested path. Read it as a one-time migration source
      // so changing to the App Folder root never strands an existing Dropbox backup.
      if (download.status === 409) {
        const detail = await download.clone().text();
        let payload: any = null;
        try { payload = JSON.parse(detail); } catch { /* keep the raw response for diagnostics */ }
        const isMissingBackup =
          (payload?.error?.['.tag'] === 'path' && payload?.error?.path?.['.tag'] === 'not_found') ||
          /^path\/not_found(?:\/|$)/.test(String(payload?.error_summary || ''));
        if (isMissingBackup) {
          const legacyDownload = await downloadAt(legacyPath);
          if (legacyDownload.ok) download = legacyDownload;
          else if (legacyDownload.status !== 409) {
            const legacyDetail = await legacyDownload.text();
            throw new Error('Dropbox legacy backup download failed: ' + legacyDetail.slice(0, 240));
          }
        }
      }
      let snapshot;
      if (download.ok) {
        const backupBlob = await download.blob();
        if (backupBlob.size > MAX_BACKUP_BYTES) throw new Error('Dropbox backup exceeds the 50 MB safety limit.');
        snapshot = JSON.parse(await backupBlob.text());
        if (snapshot?.version !== 1 || !snapshot?.data) throw new Error('The Dropbox backup format is invalid.');
        const { mergeSnapshot } = await import('../lib/localDb');
        await mergeSnapshot(snapshot);
      } else if (download.status === 409) {
        const detail = await download.text();
        let payload: any = null;
        try { payload = JSON.parse(detail); } catch { /* keep the raw response for diagnostics */ }
        const isMissingBackup =
          (payload?.error?.['.tag'] === 'path' && payload?.error?.path?.['.tag'] === 'not_found') ||
          /^path\/not_found(?:\/|$)/.test(String(payload?.error_summary || ''));
        if (!isMissingBackup) {
          throw new Error('Dropbox download conflict: ' + String(payload?.user_message || payload?.error_summary || detail).slice(0, 240));
        }
      } else {
        const detail = await download.text();
        throw new Error('Dropbox download failed: ' + detail.slice(0, 240));
      }
      const latest = await getSnapshot();
      const upload = await fetch('https://content.dropboxapi.com/2/files/upload', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + accessToken,
          'Content-Type': 'application/octet-stream',
          'Dropbox-API-Arg': JSON.stringify({ path, mode: 'overwrite', autorename: false, mute: true, strict_conflict: false })
        },
        body: JSON.stringify(latest)
      });
      if (!upload.ok) {
        const detail = await upload.text();
        throw new Error('Dropbox upload failed: ' + detail.slice(0, 240));
      }
      toast.success(fa ? 'همگام‌سازی Dropbox انجام شد.' : 'Dropbox sync completed.');
      window.location.reload();
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : t('error'));
    } finally { setDropboxBusy(false); }
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error(fa ? 'حجم فایل پشتیبان نباید بیشتر از ۵۰ مگابایت باشد.' : 'Backup file must be 50 MB or smaller.');
      const parsed = JSON.parse(await file.text());
      if (parsed?.version !== 1 || !parsed?.data || typeof parsed.data !== 'object') {
        throw new Error(fa ? 'فایل انتخاب‌شده، پشتیبان معتبر MeAlpha Pro نیست.' : 'The selected file is not a valid MeAlpha Pro backup.');
      }
      const { mergeSnapshot } = await import('../lib/localDb');
      await mergeSnapshot(parsed);
      toast.success(fa ? 'اطلاعات پشتیبان با داده‌های فعلی ادغام شد.' : 'Backup data was merged with existing data.');
      window.location.reload();
    } catch (error) {
      console.error('Backup import failed:', error);
      toast.error(error instanceof Error ? error.message : (fa ? 'بازیابی پشتیبان ناموفق بود.' : 'Could not restore the backup.'));
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const fa = settings.language === 'fa';
  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5">
      <PageHeader title={t('settings')} />
      <Panel title={fa ? 'هویت کاربری' : 'User identity'}>
        <div className="relative mb-5 h-36 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/20 via-card to-accent/15">
          {s.coverDataUrl && <img src={s.coverDataUrl} alt="Profile cover" className="absolute inset-0 h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-r from-background/70 via-background/25 to-transparent" />
          <div className="absolute bottom-4 start-5 flex items-end gap-3"><div className="h-16 w-16 overflow-hidden rounded-2xl border-2 border-background shadow-xl" style={{ background: s.avatarColor || '#168be5' }}>{s.avatarDataUrl ? <img src={s.avatarDataUrl} alt="Avatar" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-3xl text-white">{s.avatarEmoji || 'α'}</div>}</div><div className="pb-1"><div className="font-bold text-lg">{s.displayName || (fa ? 'پروفایل من' : 'My profile')}</div><div className="text-xs text-muted-foreground" dir="ltr">{s.username ? '@'+s.username : 'MeAlpha member'}</div></div></div>
        </div>
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="flex flex-col items-center gap-2">
            <div className="h-24 w-24 rounded-[1.7rem] overflow-hidden grid place-items-center text-4xl font-black text-white shadow-xl ring-2 ring-primary/25" style={{ background: s.avatarColor || '#168be5' }}>
              {s.avatarDataUrl ? <img src={s.avatarDataUrl} alt="Avatar" className="h-full w-full object-cover" /> : (s.avatarEmoji || 'α')}
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 text-xs text-primary hover:underline"><Camera className="h-4 w-4" />{fa ? 'آپلود عکس' : 'Upload photo'}<input type="file" accept="image/*" className="hidden" onChange={(e) => uploadAvatar(e.target.files?.[0])} /></label>
            {s.avatarDataUrl && <button className="text-xs text-destructive" onClick={() => set('avatarDataUrl', '')}>{fa ? 'حذف عکس' : 'Remove photo'}</button>}
          </div>
          <div className="flex-1 w-full space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{fa ? 'نام نمایشی' : 'Display name'}</Label><Input value={s.displayName || ''} onChange={(e) => set('displayName', e.target.value)} placeholder={fa ? 'نام شما' : 'Your name'} /></div>
              <div className="space-y-1.5"><Label>{fa ? 'نام کاربری' : 'Username'}</Label><Input dir="ltr" value={s.username || ''} onChange={(e) => set('username', e.target.value.replace(/[^a-zA-Z0-9_.-]/g, ''))} placeholder="username" /></div>
            </div>
            <div className="space-y-1.5"><Label>{fa ? 'بیوگرافی' : 'Bio'}</Label><Textarea rows={3} maxLength={240} value={s.bio || ''} onChange={(e) => set('bio', e.target.value)} placeholder={fa ? 'چند خط درباره خودتان...' : 'A few words about you...'} /><p className="text-xs text-muted-foreground text-end">{(s.bio || '').length}/240</p></div>
            <div className="space-y-2"><Label>{fa ? 'آواتار آماده' : 'Avatar choices'}</Label><div className="flex flex-wrap gap-2">{AVATARS.map((a) => <button key={a} type="button" onClick={() => { set('avatarEmoji', a); set('avatarDataUrl', ''); }} className={`h-10 w-10 rounded-xl border text-xl ${s.avatarEmoji === a && !s.avatarDataUrl ? 'border-primary bg-primary/15' : 'border-border'}`}>{a}</button>)}</div></div>
            <div className="space-y-2"><Label>{fa ? 'رنگ آواتار' : 'Avatar color'}</Label><div className="flex gap-2">{COLORS.map((c) => <button key={c} type="button" aria-label={c} onClick={() => set('avatarColor', c)} className={`h-7 w-7 rounded-full border-2 ${s.avatarColor === c ? 'border-foreground scale-110' : 'border-transparent'}`} style={{ background: c }} />)}</div></div>
          </div>
        </div>
        <div className="mt-5 flex justify-end border-t pt-4">
          <Button type="button" data-testid="save-profile-settings" onClick={saveProfile} disabled={busy}>
            {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
            {fa ? 'ذخیره پروفایل' : 'Save profile'}
          </Button>
        </div>
      </Panel>
      <Panel title={fa ? 'کاور پروفایل' : 'Profile cover'}>
        <div className="space-y-3">
          <div className="h-36 overflow-hidden rounded-xl border bg-gradient-to-br from-primary/30 via-card to-accent/20">
            {s.coverDataUrl && <img src={s.coverDataUrl} alt="Profile cover" className="h-full w-full object-cover" />}
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer inline-flex items-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">{fa ? 'انتخاب تصویر کاور' : 'Choose cover image'}<input type="file" accept="image/*" className="hidden" onChange={(e) => uploadCover(e.target.files?.[0])} /></label>
            {s.coverDataUrl && <Button type="button" variant="outline" onClick={() => set('coverDataUrl', '')}>{fa ? 'حذف کاور' : 'Remove cover'}</Button>}
          </div>
          <p className="text-xs text-muted-foreground">{fa ? 'تصویر کاور نباید بیشتر از ۵ مگابایت باشد.' : 'Cover image must be 5 MB or smaller.'}</p>
        </div>
      </Panel>
      <Panel title={fa ? 'ظاهر و شخصی‌سازی' : 'Appearance & personalization'}>
        <div className="space-y-4">
          <div><div className="flex items-center justify-between gap-2"><Label>{fa ? 'رنگ اصلی برنامه' : 'Accent color'}</Label><span className="text-[10px] text-muted-foreground">{fa ? 'در هر دو حالت روز و شب حفظ می‌شود' : 'Persists in both light and dark mode'}</span></div><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{THEMES.map((theme) => <button key={theme.id} type="button" aria-pressed={s.colorTheme === theme.id} data-testid={`accent-theme-${theme.id}`} onClick={() => set('colorTheme', theme.id as Settings['colorTheme'])} className={`flex items-center gap-3 rounded-xl border p-3 text-start transition-all ${s.colorTheme === theme.id ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'border-border hover:border-primary/50'}`}><span className="h-7 w-7 shrink-0 rounded-full shadow-sm" style={{ background: theme.color }} /><span className="text-sm font-medium">{fa ? theme.fa : theme.en}</span>{s.colorTheme === theme.id && <CheckCircle2 className="ms-auto h-4 w-4 text-primary" />}</button>)}</div></div>
          <div className="space-y-1.5"><Label>{fa ? 'حالت نمایش' : 'Appearance mode'}</Label><Select value={s.theme || 'dark'} onValueChange={(v) => set('theme', v as Settings['theme'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dark">{fa ? 'تیره' : 'Dark'}</SelectItem><SelectItem value="light">{fa ? 'روشن' : 'Light'}</SelectItem></SelectContent></Select></div>
          {desktopFullscreenAvailable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background/50 p-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  {fullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{fa ? 'حالت تمام‌صفحه' : 'Fullscreen mode'}</div>
                  <p className="text-xs text-muted-foreground">{fa ? 'نمایش برنامه در تمام فضای صفحه ویندوز' : 'Use the full available Windows desktop area'}</p>
                </div>
              </div>
              <Button type="button" data-testid="fullscreen-toggle" aria-pressed={fullscreen} variant={fullscreen ? 'secondary' : 'outline'} onClick={() => void toggleFullscreen()} disabled={fullscreenBusy}>
                {fullscreenBusy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                {fullscreen ? (fa ? 'خروج از تمام‌صفحه' : 'Exit fullscreen') : (fa ? 'فعال‌کردن تمام‌صفحه' : 'Enter fullscreen')}
              </Button>
            </div>
          )}
        </div>
      </Panel>
      <Panel title={fa ? 'تنظیمات عمومی' : 'General settings'}>
        <div className="grid sm:grid-cols-2 gap-5">
          <div className="space-y-1.5"><Label>{t('language')}</Label><Select value={s.language} onValueChange={(v) => set('language', v as Settings['language'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="fa">فارسی</SelectItem><SelectItem value="en">English</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5"><Label>{t('calendar')}</Label><Select value={s.calendar} onValueChange={(v) => set('calendar', v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="jalali">{t('jalali')}</SelectItem><SelectItem value="gregorian">{t('gregorian')}</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5"><Label>{t('reportCurrency')}</Label><Input value={s.currency} onChange={(e) => set('currency', e.target.value)} placeholder="IRT, IRR, USD, EUR…" /></div>
          <div className="space-y-1.5"><Label>{t('monthlyBudget')}</Label><Input type="number" value={s.monthlyBudget ?? ''} onChange={(e) => set('monthlyBudget', e.target.value === '' ? null : Number(e.target.value))} /></div>
          <div className="space-y-3 sm:col-span-2">
            <div className="flex items-center justify-between gap-3"><Label>{fa ? 'تعریف نرخ تبدیل ارز' : 'Currency exchange rates'}</Label><Button type="button" size="sm" variant="outline" onClick={() => setCurrencyPairs((rows) => [...rows, { from: 'USD', to: s.currency || 'IRT', rate: '1' }])}><Plus className="me-1 h-4 w-4" />{fa ? 'افزودن نرخ' : 'Add rate'}</Button></div>
            {currencyPairs.length === 0 && <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">{fa ? 'هنوز نرخی ثبت نشده است. برای شروع «افزودن نرخ» را بزنید.' : 'No exchange rates yet. Select Add rate to create one.'}</p>}
            {currencyPairs.map((pair, index) => <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 rounded-xl border bg-card/50 p-3">
              <div className="min-w-0 space-y-1"><Label className="text-[10px]">{fa ? 'ارز مبدا' : 'From'}</Label><Input dir="ltr" maxLength={8} value={pair.from} onChange={(e) => setCurrencyPairs((rows) => rows.map((row, i) => i === index ? { ...row, from: e.target.value.toUpperCase() } : row))} placeholder="USD" /></div>
              <span className="pb-2 text-muted-foreground">=</span>
              <div className="min-w-0 space-y-1"><Label className="text-[10px]">{fa ? 'ارز مقصد' : 'To'}</Label><Input dir="ltr" maxLength={8} value={pair.to} onChange={(e) => setCurrencyPairs((rows) => rows.map((row, i) => i === index ? { ...row, to: e.target.value.toUpperCase() } : row))} placeholder="IRR" /></div>
              <div className="min-w-0 space-y-1"><Label className="text-[10px]">{fa ? 'مقدار معادل' : 'Equivalent'}</Label><Input dir="ltr" type="number" min="0" step="any" value={pair.rate} onChange={(e) => setCurrencyPairs((rows) => rows.map((row, i) => i === index ? { ...row, rate: e.target.value } : row))} placeholder="110000" /></div>
              <Button type="button" size="icon" variant="ghost" aria-label={fa ? 'حذف نرخ' : 'Remove rate'} onClick={() => setCurrencyPairs((rows) => rows.filter((_, i) => i !== index))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>)}
            <p className="text-xs text-muted-foreground">{fa ? 'مثال: USD = IRT 26000 یعنی هر ۱ دلار برابر ۲۶٬۰۰۰ واحد IRT است. در فرم بالا ارز مبدا USD، ارز مقصد IRT و مقدار معادل 26000 را وارد کنید. نرخ معکوس و تبدیل‌های زنجیره‌ای خودکار محاسبه می‌شوند.' : 'Example: USD = IRT 26000 means 1 USD = 26,000 IRT. Enter From USD, To IRT and Equivalent 26000 above. Inverse and cross-rates are calculated automatically.'}</p>
          </div>
        </div>
        <Button className="mt-6" onClick={submit} disabled={busy}>{busy && <Loader2 className="h-4 w-4 me-2 animate-spin" />}{t('save')}</Button>
      </Panel>
      <Panel title={fa ? 'حریم خصوصی و نگهداری داده' : 'Privacy & data storage'}>
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5" />
          <div><div className="font-semibold">{fa ? 'ذخیره‌سازی محلی و آفلاین' : 'Local, offline storage'}</div><p className="text-sm text-muted-foreground mt-1">{fa ? 'اطلاعات در پایگاه داده محلی همین دستگاه ذخیره می‌شوند. برای ثبت، ویرایش و مشاهده اطلاعات اینترنت لازم نیست و هیچ همگام‌سازی ابری خودکاری انجام نمی‌شود.' : 'Your data stays in this device’s local database. No internet is needed to create, edit or view records, and no cloud sync runs automatically.'}</p></div>
        </div>
        <div className="mt-4 space-y-3 rounded-xl border border-sky-500/20 bg-sky-500/5 p-4">
          <div className="flex items-center gap-2 font-semibold"><Cloud className="h-4 w-4 text-sky-500" />Dropbox</div>
          <p className="text-sm text-muted-foreground">{fa ? 'اطلاعات ابتدا روی همین دستگاه ذخیره می‌شود. اتصال Dropbox اختیاری است و همگام‌سازی فقط با فرمان خودت انجام می‌شود؛ هیچ بارگذاری خودکاری در پس‌زمینه نداریم.' : 'Data is stored on this device first. Dropbox is optional and sync runs only when you explicitly start it; nothing uploads automatically in the background.'}</p>
          <details className="rounded-xl border bg-card/60 p-3 text-sm">
            <summary className="cursor-pointer font-semibold">{fa ? 'راهنمای کامل راه‌اندازی Dropbox' : 'Dropbox setup guide'}</summary>
            <div className="mt-3 space-y-2 text-xs leading-6 text-muted-foreground">
              <ol className="list-decimal space-y-1 ps-5">
                <li>{fa ? <>در <a className="text-primary underline" href="https://www.dropbox.com/developers/apps" target="_blank" rel="noreferrer">Dropbox App Console</a> یک برنامه بساز؛ نوع دسترسی را Scoped access و سطح دسترسی را App folder انتخاب کن.</> : <>Create an app in the <a className="text-primary underline" href="https://www.dropbox.com/developers/apps" target="_blank" rel="noreferrer">Dropbox App Console</a>; choose Scoped access and App folder access.</>}</li>
                <li>{fa ? 'در تب Permissions مجوزهای account_info.read، files.content.read و files.content.write را فعال و تغییرات را ثبت کن.' : 'In the Permissions tab, enable account_info.read, files.content.read and files.content.write, then submit the changes.'}</li>
                <li>{fa ? <>در تب OAuth 2، آدرس بازگشت ویندوز را اضافه کن: <code dir="ltr">http://localhost:4173/oauth/dropbox/callback</code></> : <>In OAuth 2, add the Windows redirect URI: <code dir="ltr">http://localhost:4173/oauth/dropbox/callback</code>.</>}</li>
                <li>{fa ? <>برای Android نیز این آدرس را اضافه کن: <code dir="ltr">https://apkswap.github.io/MeAlphaPro/oauth/dropbox/callback/</code></> : <>Also add this Android redirect URI: <code dir="ltr">https://apkswap.github.io/MeAlphaPro/oauth/dropbox/callback/</code>.</>}</li>
                <li>{fa ? 'App Key را از تنظیمات برنامه کپی کن، اینجا وارد کن و اتصال Dropbox را بزن. پس از تأیید در مرورگر به برنامه برگرد.' : 'Copy the app key, paste it here and choose Connect Dropbox. Complete authorization in the browser and return to the app.'}</li>
                <li>{fa ? 'بعد از نمایش وضعیت متصل، برای انتقال داده‌ها دکمه «همگام‌سازی اکنون» را بزن.' : 'Once the account shows as connected, press Sync now to transfer data.'}</li>
              </ol>
              <p>{fa ? <>فایل همگام‌سازی در ریشه پوشه اختصاصی برنامه با نام <code dir="ltr">mealpha-pro-sync.json</code> نگهداری می‌شود. در هر نوبت، داده‌های محلی و Dropbox ادغام می‌شوند.</> : <>The sync file is <code dir="ltr">mealpha-pro-sync.json</code> at the root of the app folder. Each sync merges local and Dropbox data.</>}</p>
            </div>
          </details>
          <div className="grid sm:grid-cols-[1fr_auto] gap-2 items-end">
            <div className="space-y-1.5"><Label>Dropbox App Key</Label><Input dir="ltr" value={s.dropboxAppKey || ''} onChange={e => set('dropboxAppKey', e.target.value.trim())} placeholder="Enter your Dropbox app key" /></div>
            <Button type="button" variant="outline" onClick={saveDropboxSettings} disabled={dropboxBusy}>{fa ? 'ذخیره App Key' : 'Save App Key'}</Button>
            <Button type="button" variant="outline" onClick={connectDropbox} disabled={dropboxBusy}>{dropboxBusy && <Loader2 className="h-4 w-4 me-2 animate-spin" />}{s.dropboxRefreshToken ? (fa ? 'اتصال مجدد' : 'Reconnect') : (fa ? 'اتصال Dropbox' : 'Connect Dropbox')}</Button>
          </div>
          {s.dropboxRefreshToken && <div className="flex items-center justify-between gap-3 text-xs text-emerald-500"><span>{fa ? 'متصل' : 'Connected'}{s.dropboxAccountName ? ' · ' + s.dropboxAccountName : ''}</span><Button type="button" size="sm" onClick={syncDropbox} disabled={dropboxBusy}>{dropboxBusy && <Loader2 className="h-4 w-4 me-2 animate-spin" />}{fa ? 'همگام‌سازی اکنون' : 'Sync now'}</Button></div>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={() => void exportBackup()}><Download className="h-4 w-4 me-2" />{fa ? 'خروجی پشتیبان' : 'Export backup'}</Button><Button type="button" variant="outline" onClick={() => importInputRef.current?.click()}><Upload className="h-4 w-4 me-2" />{fa ? 'انتخاب فایل پشتیبان' : 'Choose backup file'}</Button><input ref={importInputRef} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label={fa ? 'انتخاب فایل پشتیبان' : 'Choose backup file'} onChange={(e) => void importBackup(e.target.files?.[0])} /></div>
      </Panel>
      <div data-testid="app-version" className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
        <span>MeAlpha Pro</span>
        <span dir="ltr" className="font-semibold tracking-wide">{__APP_RELEASE_LABEL__} · {__APP_VERSION__}</span>
      </div>
    </div>
  );
}
