'use client';

import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

export function isNativePlatform(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getPlatform(): 'web' | 'ios' | 'android' {
  try {
    const platform = Capacitor.getPlatform();
    if (platform === 'ios' || platform === 'android') {
      return platform;
    }
  } catch {
    // Ignore
  }
  return 'web';
}

export async function hapticImpact(
  style: 'light' | 'medium' | 'heavy' = 'light',
  enabledOverride?: boolean,
): Promise<void> {
  const enabled = enabledOverride ?? hapticsEnabled;
  if (!enabled || typeof window === 'undefined') return;

  try {
    if (isNativePlatform()) {
      const mapped =
        style === 'heavy'
          ? ImpactStyle.Heavy
          : style === 'medium'
            ? ImpactStyle.Medium
            : ImpactStyle.Light;
      await Haptics.impact({ style: mapped });
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const duration = style === 'heavy' ? 35 : style === 'medium' ? 20 : 10;
      navigator.vibrate(duration);
    }
  } catch {
    // Ignore unsupported vibration errors
  }
}

export async function hapticNotification(
  type: 'success' | 'warning' | 'error' = 'success',
  enabledOverride?: boolean,
): Promise<void> {
  const enabled = enabledOverride ?? hapticsEnabled;
  if (!enabled || typeof window === 'undefined') return;

  try {
    if (isNativePlatform()) {
      const mapped =
        type === 'error'
          ? NotificationType.Error
          : type === 'warning'
            ? NotificationType.Warning
            : NotificationType.Success;
      await Haptics.notification({ type: mapped });
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const pattern =
        type === 'error' ? [35, 30, 35] : type === 'warning' ? [25, 25, 25] : [15, 20, 25];
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration errors
  }
}

export async function initNativeStatusBar(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Light });
  } catch {
    // Ignore if unavailable
  }
  try {
    await StatusBar.setBackgroundColor({ color: '#FDF8F5' });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // Ignored on Android 15+ or iOS where backgroundColor/overlays are unsupported
  }
}

export interface NativeShareOptions {
  title?: string;
  text?: string;
  url?: string;
  dialogTitle?: string;
  files?: File[];
}

export function canShareFiles(files: File[]): boolean {
  if (typeof navigator === 'undefined' || files.length === 0) return false;
  try {
    return (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files })
    );
  } catch {
    return false;
  }
}

export async function canUseNativeShare(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (isNativePlatform()) {
      const res = await Share.canShare();
      return Boolean(res.value);
    }
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  } catch {
    return false;
  }
}

export async function nativeShare(options: NativeShareOptions): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  try {
    if (isNativePlatform()) {
      const can = await Share.canShare();
      if (can.value) {
        await Share.share({
          title: options.title,
          text: options.text,
          url: options.url,
          dialogTitle: options.dialogTitle,
        });
        return true;
      }
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      if (
        options.files &&
        options.files.length > 0 &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: options.files })
      ) {
        await navigator.share({
          files: options.files,
          title: options.title,
          text: options.text,
        });
        return true;
      }

      await navigator.share({
        title: options.title,
        text: options.text,
        url: options.url,
      });
      return true;
    }
  } catch {
    // User cancelled share sheet or platform blocked call
    return false;
  }

  return false;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    }
  } catch {
    return false;
  }

  return false;
}
