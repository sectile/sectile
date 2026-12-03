<script setup lang="ts">
import {
  createDataTreeGridComponents,
  createTabularSource,
  defineComponentHandlers,
  useDataTreeGrid,
  type TabularGroupSelectionAggregate,
  type TabularRowSelection,
} from "@connextable/ui";
import { ChevronRight } from "@lucide/vue";
import { computed, watch } from "vue";

const site = { kind: "leaf", id: "site", parentGroupID: "platform", depth: 1, cells: { selected: null, service: "웹사이트", team: "프런트엔드" } } as const;
const api = { kind: "leaf", id: "api", parentGroupID: "integrations", depth: 2, cells: { selected: null, service: "파트너 API", team: "백엔드" } } as const;
const support = { kind: "leaf", id: "support", parentGroupID: null, depth: 0, cells: { selected: null, service: "고객 지원", team: "운영" } } as const;

// The example service holds full group membership independently of the visible rows.
const membership: Readonly<Record<string, readonly string[]>> = {
  platform: [site.id, api.id],
  integrations: [api.id],
};
const membershipRevision = 1;

const tree = useDataTreeGrid({
  defaultExpansion: ["platform"],
  source: createTabularSource({
    columns: [{ id: "selected" }, { id: "service" }, { id: "team" }],
    source: {
      read({ expansion }) {
        const platformOpen = expansion.includes("platform");
        const integrationsOpen = expansion.includes("integrations");
        const platform = {
          kind: "group", id: "platform", parentGroupID: null, depth: 0, expanded: platformOpen,
          cells: { selected: null, service: "플랫폼", team: "서비스 팀" },
        } as const;
        const integrations = {
          kind: "group", id: "integrations", parentGroupID: "platform", depth: 1, expanded: integrationsOpen,
          cells: { selected: null, service: "외부 연동", team: "파트너 팀" },
        } as const;
        return {
          rows: platformOpen ? [platform, site, integrations, ...(integrationsOpen ? [api] : []), support] : [platform, support],
          matchingLeafCount: 3,
        };
      },
    },
  }),
});
const DataTreeGrid = createDataTreeGridComponents(tree);
const state = computed(() => tree.snapshot.value.tabular.state);
watch([() => state.value.sourceGeneration, () => state.value.queryRevision], ([sourceGeneration, queryRevision]) => {
  tree.dispatch({ type: "sync-group-membership-revision", sourceGeneration, queryRevision, membershipRevision });
}, { immediate: true });

function selected(id: string, selection: TabularRowSelection) {
  return selection.kind === "explicit-rows" ? selection.rowIDs.includes(id) : !selection.excludedRowIDs.includes(id);
}

const aggregates = computed(() => {
  const { sourceGeneration, queryRevision, rowSelectionRevision, rowSelection, groupSelection } = state.value;
  return new Map<string, TabularGroupSelectionAggregate | null>(Object.entries(membership).map(([groupID, ids]) => [
    groupID,
    groupSelection.membershipRevision === membershipRevision ? {
      scope: { groupID, sourceGeneration, queryRevision, rowSelectionRevision, membershipRevision },
      totalLeafCount: ids.length,
      selectedLeafCount: ids.filter(id => selected(id, rowSelection)).length,
    } : null,
  ]));
});

const treeHandlers = defineComponentHandlers(DataTreeGrid.Root, {
  async "onDispatch:command"({ value: command }) {
    if (command.type !== "request-bulk-selection" || command.target.kind !== "group-leaves" || !command.target.intent) return;
    const { scope, requestID, rowSelection, selected: selectGroup } = command.target.intent;
    await new Promise<void>(resolve => setTimeout(resolve, 200));
    if (tree.getSnapshot().tabular.state.groupSelection.pending?.requestID !== requestID) return;

    const ids = membership[scope.groupID];
    if (scope.membershipRevision !== membershipRevision || !ids) {
      tree.dispatch({ type: "fail-group-leaf-selection", requestID, scope });
      return;
    }
    const changedRowIDs = ids.filter(id => selected(id, rowSelection) !== selectGroup);
    tree.dispatch({ type: "resolve-group-leaf-selection", requestID, scope, changedRowIDs });
  },
});
</script>

<template>
  <DataTreeGrid.Provider>
    <DataTreeGrid.Root aria-label="서비스 담당 팀" v-bind="treeHandlers">
      <DataTreeGrid.Header>
        <DataTreeGrid.HeaderRow>
          <DataTreeGrid.ColumnHeader column="selected">
            <DataTreeGrid.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="검색 결과 모두 선택" />
          </DataTreeGrid.ColumnHeader>
          <DataTreeGrid.ColumnHeader column="service">서비스</DataTreeGrid.ColumnHeader>
          <DataTreeGrid.ColumnHeader column="team">담당 팀</DataTreeGrid.ColumnHeader>
        </DataTreeGrid.HeaderRow>
      </DataTreeGrid.Header>
      <DataTreeGrid.Body v-slot="{ row }">
        <DataTreeGrid.Cell column="selected">
          <DataTreeGrid.BulkSelectionControl
            v-if="row.kind === 'group'"
            :target="{ kind: 'group-leaves', groupID: row.id }"
            :group-selection="aggregates.get(row.id) ?? null"
            :aria-label="`${row.cells.service} 하위 서비스 선택`"
          />
          <DataTreeGrid.RowSelectionControl v-else name="service" :value="row.id" :aria-label="`${row.cells.service} 선택`" />
        </DataTreeGrid.Cell>
        <DataTreeGrid.Cell column="service" data-ui-tree-column>
          <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.service} 하위 서비스 펼치기`">
            <ChevronRight aria-hidden="true" />
          </DataTreeGrid.RowDisclosure>
          {{ row.cells.service }}
        </DataTreeGrid.Cell>
        <DataTreeGrid.Cell column="team">{{ row.cells.team }}</DataTreeGrid.Cell>
      </DataTreeGrid.Body>
    </DataTreeGrid.Root>
    <p v-if="state.groupSelection.error" role="status">그룹 선택을 처리하지 못했습니다. 다시 시도해 주세요.</p>
  </DataTreeGrid.Provider>
</template>
