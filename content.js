(() => {
  'use strict';

  const ROW = 'ytd-playlist-video-renderer';
  const BUTTON = 'watch-later-trash-button';
  let busy = false;

  function isWatchLater() {
    return location.pathname === '/playlist' && new URLSearchParams(location.search).get('list') === 'WL';
  }

  function closeMenu() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  }

  function findRemoveItem(menu) {
    // YouTube exposes the playlist edit command on the menu item's renderer data.
    return [...menu.querySelectorAll('ytd-menu-service-item-renderer')].find(item => {
      const endpoint = item.data?.serviceEndpoint;
      const actions = endpoint?.playlistEditEndpoint?.actions ||
        endpoint?.commandExecutorCommand?.commands?.flatMap(command => command.playlistEditEndpoint?.actions || []) || [];
      return actions.some(action => action.action === 'ACTION_REMOVE_VIDEO');
    });
  }

  function waitForRemoveMenu(timeout = 2000) {
    return new Promise(resolve => {
      const start = Date.now();
      const check = () => {
        const menus = [...document.querySelectorAll('ytd-menu-popup-renderer')].filter(menu => menu.getClientRects().length);
        const item = menus.map(findRemoveItem).find(Boolean);
        if (item) return resolve(item);
        if (Date.now() - start >= timeout) return resolve(null);
        requestAnimationFrame(check);
      };
      check();
    });
  }

  async function removeVideo(row, button) {
    if (busy || !isWatchLater()) return;
    const menuButton = row.querySelector('ytd-menu-renderer yt-icon-button button, ytd-menu-renderer button');
    if (!menuButton) return;
    busy = true;
    button.disabled = true;
    button.title = 'Removing from Watch Later...';
    try {
      // Close any existing menu first, so an unrelated menu cannot be selected.
      closeMenu();
      menuButton.click();
      const item = await waitForRemoveMenu();
      if (!item || !row.isConnected || !isWatchLater()) {
        closeMenu();
        button.title = 'Could not remove video. Try YouTube’s menu.';
        return;
      }
      item.click();
      button.title = 'Remove from Watch Later';
    } finally {
      button.disabled = false;
      busy = false;
    }
  }

  function update() {
    if (!isWatchLater()) {
      document.querySelectorAll(`.${BUTTON}`).forEach(button => button.remove());
      return;
    }
    document.querySelectorAll(ROW).forEach(row => {
      if (row.querySelector(`.${BUTTON}`)) return;
      const menu = row.querySelector('ytd-menu-renderer');
      if (!menu) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = BUTTON;
      button.title = 'Remove from Watch Later';
      button.setAttribute('aria-label', 'Remove video from Watch Later');
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 4V3h8v1h5v2H3V4h5zm-2 4h12l-1 12H7L6 8zm3 2 .6 8h1L10 10H9zm4 0-.6 8h1l.6-8h-1z"/></svg>';
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        void removeVideo(row, button);
      });
      menu.insertAdjacentElement('beforebegin', button);
    });
  }

  let scheduled = false;
  const scheduleUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; update(); });
  };
  new MutationObserver(scheduleUpdate).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('yt-navigate-finish', scheduleUpdate);
  scheduleUpdate();
})();
