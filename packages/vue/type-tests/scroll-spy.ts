import { shallowRef } from 'vue';
import { useScrollSpy, type ScrollSpyHeading } from '@sectile/vue/scroll-spy';

const content = shallowRef<HTMLElement | null>(null);
const root = shallowRef<HTMLElement | null>(null);
const outline = useScrollSpy({ id: 'article', content, scrollRoot: root, levels: [2, 3] });
outline.activeHeading.value satisfies ScrollSpyHeading | undefined;
outline.scrollToHeading('intro', { focus: true, hash: 'replace' });
outline.refresh();

// @ts-expect-error The root is a template ref so its lifetime can be observed.
useScrollSpy({ id: 'article', content, scrollRoot: document.body });
