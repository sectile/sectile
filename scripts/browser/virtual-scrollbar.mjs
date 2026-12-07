import assert from 'node:assert/strict';

export async function verifyNativeVirtualScrollbar(chromium, url) {
  const browser = await chromium.launch({
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-features=OverlayScrollbar'],
    ...(process.env['SECTILE_CHROMIUM_PATH'] ? { executablePath: process.env['SECTILE_CHROMIUM_PATH'] } : {}),
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
    const session = await page.context().newCDPSession(page);
    await page.goto(`${url}/interactions`);
    const { x, y, gutter } = await page.evaluate(async () => {
      const { mountVirtualScrollbarProbe } = await import('/high-level-document-virtual-fixture.mjs');
      return mountVirtualScrollbarProbe();
    });
    assert.ok(gutter >= 16, `expected a native scrollbar gutter, got ${gutter}px`);

    const frames = [];
    session.on('Page.screencastFrame', ({ data, sessionId }) => {
      frames.push(data);
      void session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await session.send('Page.startScreencast', { format: 'png', maxWidth: 500, maxHeight: 300 });
    await page.mouse.move(x, y);
    await page.mouse.down();
    const prearmed = await page.locator('#native-virtual-scroll').evaluate(root => root.style.backgroundImage);
    assert.match(prearmed, /^linear-gradient\(/u, 'the native gutter drag should prepare painting before it moves');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    for (let step = 1; step <= 20; step++) {
      await page.mouse.move(x, y + step * 10);
      await new Promise(resolve => setTimeout(resolve, 8));
    }
    await page.mouse.up();
    await page.waitForFunction(() => {
      const root = document.querySelector('#native-virtual-scroll');
      const index = Math.floor(root.scrollTop / 48);
      return root.scrollTop > 500_000 && root.querySelector(`[data-scrollbar-row="${index}"]`);
    });
    const destination = await page.locator('#native-virtual-scroll').evaluate(root => ({
      top: root.scrollTop,
      paint: root.style.backgroundImage,
      mounted: [...root.querySelectorAll('[data-scrollbar-row]')].map(row => Number(row.dataset.scrollbarRow)),
    }));
    await session.send('Page.stopScreencast');
    assert.ok(destination.top > 500_000, JSON.stringify(destination));
    assert.ok(destination.mounted.length <= 11 && destination.mounted.includes(Math.floor(destination.top / 48)), JSON.stringify(destination));
    assert.ok(frames.length >= 12, `expected frames during the drag, got ${frames.length}`);

    const blankFrames = await page.evaluate(async samples => {
      const canvas = new OffscreenCanvas(1, 1);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      let blanks = 0;
      for (const data of samples) {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        const height = Math.floor(canvas.height * 280 / 600);
        const { data: pixels } = context.getImageData(Math.floor(canvas.width * 0.36), 1, 1, height);
        let white = 0;
        for (let index = 0; index < pixels.length; index += 4) {
          if (pixels[index] > 225 && pixels[index + 1] > 225 && pixels[index + 2] > 225) white++;
        }
        if (white > height / 2) blanks++;
      }
      return blanks;
    }, frames);
    assert.ok(blankFrames <= 2, `${blankFrames}/${frames.length} frames had more than half the viewport blank; ${JSON.stringify({ prearmed, destination })}`);
    return { id: 'virtual-native-scrollbar', frames: frames.length, blankFrames, destination: destination.top };
  } finally {
    await browser.close();
  }
}
