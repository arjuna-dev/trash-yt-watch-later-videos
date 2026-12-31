(() => {
  'use strict';

  const ROW = 'ytd-playlist-video-renderer';
  const BUTTON = 'watch-later-trash-button';

  function isWatchLater() {
    return location.pathname === '/playlist' && new URLSearchParams(location.search).get('list') === 'WL';
  }

  function removalItem(row) {
    return row.data?.menu?.menuRenderer?.items
      ?.map(item => item.menuServiceItemRenderer)
      .find(item => {
        const edit = item?.serviceEndpoint?.playlistEditEndpoint;
        return edit?.playlistId === 'WL' && edit.actions?.some(action =>
          action.action === 'ACTION_REMOVE_VIDEO' && action.setVideoId === row.data.setVideoId
        );
      });
  }

  function removeVideo(row, button) {
    if (!isWatchLater() || !row.isConnected) return;
    const item = removalItem(row);
    if (!item) {
      button.title = 'Could not find YouTube’s remove action. Refresh and try again.';
      return;
    }

    // Run YouTube's own service item in the page's context, without opening a menu.
    // It handles the request, playlist updates, and YouTube's normal undo message.
    const serviceItem = document.createElement('ytd-menu-service-item-renderer');
    serviceItem.hidden = true;
    serviceItem.data = item;
    row.appendChild(serviceItem);
    serviceItem.click();
    // Keep the request's originating element alive while YouTube processes it.
    setTimeout(() => serviceItem.remove(), 30000);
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
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('d', 'M8 4V3h8v1h5v2H3V4h5zm-2 4h12l-1 12H7L6 8zm3 2 .6 8h1L10 10H9zm4 0-.6 8h1l.6-8h-1z');
      svg.appendChild(path);
      button.appendChild(svg);
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        removeVideo(row, button);
      });
      menu.parentElement.classList.add('watch-later-trash-controls');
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
