// Section links begin at the top of that topic, even after reading further
// inside its scroll area. Wheel, touch, and keyboard scrolling stay native.
function resetChapter(hash: string) {
  if (!hash) return;
  try {
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    target?.closest<HTMLElement>('.chapter')?.scrollTo({ top: 0, behavior: 'instant' });
  } catch { /* An invalid fragment leaves normal browser navigation in place. */ }
}

document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element)?.closest<HTMLAnchorElement>('a[href]');
  if (!link || link.target === '_blank') return;
  const url = new URL(link.href, location.href);
  if (url.origin === location.origin && url.pathname === location.pathname) resetChapter(url.hash);
});
window.addEventListener('hashchange', () => resetChapter(location.hash));
