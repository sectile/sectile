export default defineNuxtPlugin({
  name: "docs-history",
  dependsOn: ["nuxt:router"],
  setup() {
    const history = useRouter().options.history;
    let historyEntry: typeof history.state | undefined;
    history.listen((_to, _from, { type }) => {
      if (type === "pop") historyEntry = history.state;
    });
    return { provide: { isDocsHistoryNavigation: () => historyEntry === history.state } };
  },
});
