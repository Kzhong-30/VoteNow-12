export async function getFingerprint(): Promise<string> {
  if (typeof window === 'undefined') return 'server';

  const components: string[] = [];

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillText('voting_fingerprint_canvas_hash', 2, 2);
      ctx.beginPath();
      ctx.arc(50, 50, 20, 0, Math.PI * 2);
      ctx.stroke();
      components.push(canvas.toDataURL());
    }
  } catch (e) {
    components.push('canvas_fallback');
  }

  try {
    components.push(`screen:${screen.width}x${screen.height}x${screen.colorDepth}x${window.devicePixelRatio}`);
  } catch (e) {
    components.push('screen_fallback');
  }

  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    components.push(`tz:${timezone}`);
  } catch (e) {
    components.push('tz_fallback');
  }

  try {
    components.push(`lang:${navigator.language}`);
    if (navigator.languages) {
      components.push(`langs:${navigator.languages.join(',')}`);
    }
  } catch (e) {
    components.push('lang_fallback');
  }

  try {
    components.push(`platform:${navigator.platform}`);
  } catch (e) {
    components.push('platform_fallback');
  }

  try {
    if (navigator.userAgent) {
      const ua = navigator.userAgent;
      components.push(`ua:${ua.substring(0, 100)}`);
    }
  } catch (e) {
    components.push('ua_fallback');
  }

  try {
    components.push(`cores:${navigator.hardwareConcurrency || 'unknown'}`);
  } catch (e) {
    components.push('cores_fallback');
  }

  try {
    components.push(`mem:${(navigator as any).deviceMemory || 'unknown'}`);
  } catch (e) {
    components.push('mem_fallback');
  }

  const combined = components.join('|');

  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }

  return Math.abs(hash).toString(16);
}
