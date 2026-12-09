import test from 'node:test'; import assert from 'node:assert/strict'; import { createSSRApp, h } from 'vue'; import { renderToString } from '@vue/server-renderer'; import { ToastClose, ToastDescription, ToastPortal, ToastProvider, ToastRoot, ToastTitle, ToastViewport } from '../.verification-dist/toast.js';
test('Vue toast names adopted dismiss buttons in the server output', async () => {
  const app = createSSRApp({ render: () => h(ToastProvider, { toasts: [{ id: 'a', title: 'Saved' }, { id: 'b', title: 'Updated' }] }, () =>
    h(ToastViewport, null, () => [
      h(ToastRoot, { value: 'a' }, () => h(ToastClose, { asChild: true }, () => h('button'))),
      h(ToastRoot, { value: 'b' }, () => h(ToastClose, { asChild: true }, () => h('button', { 'aria-label': 'Close update' }))),
    ])) });
  const html = await renderToString(app);
  assert.match(html, /aria-label="Dismiss notification"/);
  assert.match(html, /aria-label="Close update"/);
});
test('Vue toast renders persistent native live-region composition', async () => { const app = createSSRApp({ render: () => h(ToastProvider, { initialToasts: [{ id: 'saved', title: 'Saved', description: 'Deployment complete', kind: 'success' }] }, { default: ({ toasts }) => h(ToastViewport, null, { default: () => toasts.map((toast) => h(ToastRoot, { value: toast.id }, { default: () => [h(ToastTitle), h(ToastDescription), h(ToastClose, null, { default: () => 'Close' })] })) }) }) }); const html = await renderToString(app);
  // One named region is the live region; its notifications stay items of a list (HTML forbids `region` on a list).
  assert.match(html, /<section tabindex="-1" role="region" aria-label="Notifications" aria-live="polite" data-scope="toast" data-part="viewport"[^>]*><ol data-scope="toast" data-part="list"><li [^>]*data-part="root"/);
  assert.equal(html.match(/aria-live=/g)?.length, 1); assert.doesNotMatch(html, /role="(?:status|alert)"/); assert.match(html, /Saved/); assert.match(html, /Deployment complete/); assert.match(html, /Dismiss notification/); });

test('Vue toast supports controlled items, localized close labels, portal composition, and swipe state', async () => { const app = createSSRApp({ render: () => h(ToastProvider, { toasts: [{ id: 'saved', title: '저장됨', kind: 'success' }], closeLabel: '알림 닫기', swipeDirection: 'left' }, { default: ({ toasts }) => h(ToastPortal, { disabled: true }, { default: () => h(ToastViewport, null, { default: () => toasts.map((toast) => h(ToastRoot, { value: toast.id }, { default: () => [h(ToastTitle), h(ToastClose)] })) }) }) }) }); const html = await renderToString(app); assert.match(html, /저장됨/); assert.match(html, /aria-label="알림 닫기"/); assert.match(html, /data-swipe-direction="left"/); assert.match(html, /tabindex="-1"/); });

test('Vue toast applies maxVisible before SSR output', async () => { const app = createSSRApp({ render: () => h(ToastProvider, { initialToasts: [{ id: 'one', title: 'One' }, { id: 'two', title: 'Two' }], maxVisible: 1 }, { default: ({ toasts }) => h(ToastViewport, null, { default: () => toasts.map((toast) => h(ToastRoot, { value: toast.id }, { default: () => h(ToastTitle) })) }) }) }); const html = await renderToString(app); assert.doesNotMatch(html, />One</); assert.match(html, />Two</); });
