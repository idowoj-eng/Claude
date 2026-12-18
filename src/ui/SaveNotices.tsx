import { useEffect, useState } from 'react';
import { isInAppBrowser, restoredFromBackup } from '../lib/backup';

/** Shown when the game was opened inside WhatsApp/Gmail/Facebook, whose storage is separate and easily lost. */
export function InAppBanner() {
  const [copied, setCopied] = useState(false);
  if (!isInAppBrowser(navigator.userAgent)) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); } catch { prompt('העתיקו את הקישור:', location.href); }
  };
  return (
    <div className="inapp-banner" role="alert">
      <div className="inapp-title">⚠️ כדי שההתקדמות תישמר, פתחו את המשחק בכרום</div>
      <div className="inapp-steps">לחצו על ⋮ למעלה ← ״פתיחה בכרום״ (או העתיקו את הקישור והדביקו בכרום)</div>
      <button className="btn" onClick={copy}>{copied ? '✅ הקישור הועתק' : '📋 העתקת הקישור'}</button>
    </div>
  );
}

/** One-time note after the save was brought back from the safety copy. */
let toastShown = false;
export function RestoredToast() {
  const [show, setShow] = useState(() => restoredFromBackup && !toastShown);
  useEffect(() => {
    if (!show) return;
    toastShown = true;
    const t = setTimeout(() => setShow(false), 4000);
    return () => clearTimeout(t);
  }, [show]);
  return show ? <div className="toast restored" onClick={() => setShow(false)}>♻️ ההתקדמות שוחזרה</div> : null;
}
