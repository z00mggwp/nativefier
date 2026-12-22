import * as path from 'path';

import { BrowserWindow, WebContentsView } from 'electron';

import * as log from '../helpers/loggingHelper';

const WIDTH = 380;
const HEIGHT = 48;
const MARGIN = 16;

const openBars = new Map<BrowserWindow, WebContentsView>();

/**
 * Opens the search field in the top right corner of the window.
 * If it is already open, it gets the focus again.
 */
export function openFindBar(window: BrowserWindow): void {
  log.debug('openFindBar');
  const existing = openBars.get(window);
  if (existing) {
    existing.webContents.focus();
    existing.webContents.send('find-select');
    return;
  }

  const view = new WebContentsView({
    webPreferences: {
      // Only ever shows our own static page, and never leaves it
      nodeIntegration: true,
      contextIsolation: false,
      sandbox: false,
    },
  });
  openBars.set(window, view);
  view.setBackgroundColor('#00000000');

  const place = (): void => {
    const [width] = window.getContentSize();
    view.setBounds({
      x: Math.max(0, width - WIDTH - MARGIN),
      y: 0,
      width: Math.min(WIDTH, width),
      height: HEIGHT,
    });
  };
  const onFound = (
    _event: unknown,
    result: { activeMatchOrdinal: number; matches: number },
  ): void => {
    view.webContents.send(
      'find-result',
      result.activeMatchOrdinal,
      result.matches,
    );
  };
  const close = (): void => {
    if (!openBars.delete(window)) {
      return;
    }
    if (!window.isDestroyed()) {
      window.off('resize', place);
      window.webContents.off('found-in-page', onFound);
      window.webContents.stopFindInPage('keepSelection');
      window.contentView.removeChildView(view);
      window.webContents.focus();
    }
    // A view does not go away by itself, not even together with its window
    view.webContents.close();
  };

  view.webContents.ipc.on(
    'find',
    (_event, text: string, forward: boolean, isNew: boolean) => {
      if (text) {
        window.webContents.findInPage(text, { forward, findNext: isNew });
      } else {
        window.webContents.stopFindInPage('clearSelection');
      }
    },
  );
  view.webContents.ipc.on('find-close', close);
  view.webContents.on('will-navigate', (event) => event.preventDefault());
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  window.on('resize', place);
  window.once('closed', close);
  window.webContents.on('found-in-page', onFound);

  place();
  window.contentView.addChildView(view);
  view.webContents
    .loadFile(path.join(__dirname, 'static', 'find.html'))
    .then(() => view.webContents.focus())
    .catch((err: unknown) => log.error('openFindBar ERROR', err));
}
