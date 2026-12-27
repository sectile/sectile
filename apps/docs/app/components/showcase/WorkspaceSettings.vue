<script setup lang="ts">
import { defineComponentHandlers, defineFormHandlers, defineTheme } from '@sectile/opus'
import { Bell, Keyboard, Palette, SlidersHorizontal, UserPlus, Users, X } from '@lucide/vue'
import { computed, reactive, ref, type Component } from 'vue'

interface Member {
  name: string
  email: string
  role: 'owner' | 'editor' | 'viewer'
  invited?: boolean
}

type SectionId = 'general' | 'appearance' | 'notifications' | 'members' | 'shortcuts'

const sections: readonly { id: SectionId; group: string; label: string; description: string; icon: Component; words: string }[] = [
  { id: 'general', group: '작업 공간', label: '일반', description: '작업 공간의 이름과 새 문서의 기본값을 정합니다.', icon: SlidersHorizontal, words: '이름 언어 시작 요일 첫 화면 공유 범위' },
  { id: 'members', group: '작업 공간', label: '구성원', description: '함께 쓰는 사람과 권한을 관리합니다.', icon: Users, words: '초대 권한 이메일' },
  { id: 'appearance', group: '내 화면', label: '모양', description: '이 기기에서 보이는 모양입니다. 바꾸면 바로 적용됩니다.', icon: Palette, words: '화면 모드 밀도 어둡게 밝게 움직임' },
  { id: 'notifications', group: '내 화면', label: '알림', description: '받을 알림과 받는 시간을 정합니다.', icon: Bell, words: '댓글 언급 이메일 방해 금지' },
  { id: 'shortcuts', group: '내 화면', label: '단축키', description: '문서를 편집할 때 쓰는 단축키입니다.', icon: Keyboard, words: '키보드 저장 검색' },
]
const languages = [{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }, { value: 'ja', label: '日本語' }]
const weekStarts = [{ value: 'monday', label: '월요일' }, { value: 'sunday', label: '일요일' }]
const homes = [{ value: 'recent', label: '최근 문서' }, { value: 'inbox', label: '받은 알림' }, { value: 'last', label: '마지막에 본 문서' }]
const shares = [
  { value: 'private', label: '초대한 사람만', description: '문서마다 볼 사람을 직접 고릅니다.' },
  { value: 'workspace', label: '작업 공간 전체', description: '구성원이면 누구나 문서를 찾아 볼 수 있습니다.' },
]
const schemes = [{ value: 'system', label: '시스템' }, { value: 'light', label: '밝게' }, { value: 'dark', label: '어둡게' }]
const densities = [{ value: 'compact', label: '촘촘하게' }, { value: 'comfortable', label: '기본' }, { value: 'spacious', label: '넉넉하게' }]
const channels = [
  { value: 'comment', label: '댓글', description: '내 문서에 댓글이 달리면 알립니다.' },
  { value: 'mention', label: '언급', description: '다른 사람이 나를 언급하면 알립니다.' },
  { value: 'share', label: '공유', description: '새 문서를 나와 공유하면 알립니다.' },
]
const digests = [{ value: 'daily', label: '매일 아침' }, { value: 'weekly', label: '매주 월요일' }, { value: 'off', label: '받지 않음' }]
const roles = [{ value: 'owner', label: '소유자' }, { value: 'editor', label: '편집' }, { value: 'viewer', label: '보기' }]
const shortcuts = [
  { group: '문서', items: [{ label: '저장', keys: 'Mod+S' }, { label: '새 문서', keys: 'Mod+Alt+N' }, { label: '문서 찾기', keys: 'Mod+K' }] },
  { group: '편집', items: [{ label: '굵게', keys: 'Mod+B' }, { label: '실행 취소', keys: 'Mod+Z' }, { label: '다시 실행', keys: 'Mod+Shift+Z' }] },
]

const settings = reactive({
  name: '모루 스튜디오',
  language: 'ko' as string | null,
  weekStart: 'monday' as string | null,
  home: 'recent' as string | null,
  share: 'private' as string | null,
  scheme: 'system' as 'system' | 'light' | 'dark',
  density: 'compact' as 'compact' | 'comfortable' | 'spacious',
  calm: false,
  channels: ['comment', 'mention'],
  digest: 'weekly' as string | null,
  quiet: true,
})
const members = ref<Member[]>([
  { name: '김서연', email: 'seoyeon@example.com', role: 'owner' },
  { name: '이준호', email: 'junho@example.com', role: 'editor' },
  { name: 'Mina Park', email: 'mina@example.com', role: 'editor' },
  { name: '박도윤', email: 'doyun@example.com', role: 'viewer' },
])

const theme = computed(() => defineTheme({
  density: settings.density,
  ...(settings.scheme === 'system' ? {} : { colorScheme: settings.scheme }),
  ...(settings.calm ? { tokens: { motion: { fast: '0s', standard: '0s' } } } : {}),
}))

const query = ref('')
const current = ref<SectionId>('general')
const section = computed(() => sections.find(item => item.id === current.value) ?? sections[0]!)
const found = computed(() => {
  const search = query.value.trim().toLowerCase()
  return sections.filter(item => `${item.label} ${item.words}`.toLowerCase().includes(search))
})
const groups = computed(() => [...new Set(found.value.map(item => item.group))]
  .map(label => ({ label, items: found.value.filter(item => item.group === label) })))

const inviteEmail = ref('')
const { bindings: inviteForm } = defineFormHandlers({
  submit() {
    const email = inviteEmail.value.trim()
    if (!members.value.some(member => member.email === email)) {
      members.value.push({ name: email.split('@')[0] ?? email, email, role: 'viewer', invited: true })
    }
    inviteEmail.value = ''
  },
})

const memberHandlers = (member: Member) => defineComponentHandlers('Select', {
  'update:modelValue'(value) {
    if (value === 'editor' || value === 'viewer') member.role = value
  },
})

function removeMember(member: Member) {
  members.value = members.value.filter(item => item !== member)
}
</script>

<template>
  <UIThemeProvider class="workspace-settings" :theme="theme">
    <UIDashboard variant="inset" class="settings-shell">
      <template #sidebar>
        <UIDashboardSidebar label="설정">
          <template #header><strong class="settings-brand">설정</strong></template>
          <template #navigation-header><UISearchField v-model="query" aria-label="설정 검색" placeholder="설정 검색" /></template>
          <UIDashboardNavGroup v-for="group in groups" :key="group.label" :label="group.label">
            <UIDashboardNavItem v-for="item in group.items" :key="item.id" :label="item.label" :icon="item.icon"
              :current="current === item.id ? 'page' : undefined" @click="current = item.id" />
          </UIDashboardNavGroup>
          <p v-if="!groups.length" class="settings-empty">찾는 설정이 없습니다.</p>
        </UIDashboardSidebar>
      </template>

      <UIDashboardPanel as="main" class="settings-panel" :scroll-label="`${section.label} 설정`">
        <div class="settings-content">
          <header class="settings-heading">
            <h1>{{ section.label }}</h1>
            <p>{{ section.description }}</p>
          </header>

          <template v-if="current === 'general'">
            <UICard as="section" :heading-level="2" title="작업 공간">
              <UIFormField layout="row" label="이름" description="구성원과 초대받은 사람에게 보입니다.">
                <UITextField v-model="settings.name" class="settings-control" maxlength="40" />
              </UIFormField>
              <UIFormField layout="row" label="언어" description="메뉴와 알림에 쓰는 언어입니다.">
                <UISelect v-model="settings.language" class="settings-control" :options="languages" />
              </UIFormField>
              <UIFormField layout="row" label="한 주의 시작" description="달력과 주간 요약에 적용합니다.">
                <UIRadioGroup v-model="settings.weekStart" variant="segmented" :options="weekStarts" />
              </UIFormField>
              <UIFormField layout="row" label="첫 화면" description="앱을 열 때 먼저 보이는 곳입니다.">
                <UISelect v-model="settings.home" class="settings-control" :options="homes" />
              </UIFormField>
            </UICard>
            <UICard as="section" :heading-level="2" title="새 문서의 공유 범위" description="이미 만든 문서에는 영향을 주지 않습니다.">
              <UIRadioGroup v-model="settings.share" variant="card" :options="shares" aria-label="새 문서의 공유 범위" />
            </UICard>
          </template>

          <UICard v-else-if="current === 'appearance'" as="section" :heading-level="2" title="화면">
            <UIFormField layout="row" label="화면 모드" description="시스템을 고르면 기기의 설정을 따릅니다.">
              <UIRadioGroup v-model="settings.scheme" variant="segmented" :options="schemes" />
            </UIFormField>
            <UIFormField layout="row" label="밀도" description="컨트롤의 높이와 글자 크기, 간격이 함께 바뀝니다.">
              <UIRadioGroup v-model="settings.density" variant="segmented" :options="densities" />
            </UIFormField>
            <UIFormField layout="row" label="움직임 줄이기" description="창과 메뉴가 바로 나타납니다.">
              <UISwitch v-model="settings.calm" />
            </UIFormField>
          </UICard>

          <template v-else-if="current === 'notifications'">
            <UICard as="section" :heading-level="2" title="바로 받는 알림">
              <UICheckboxGroup v-model="settings.channels" :options="channels" aria-label="바로 받는 알림" />
            </UICard>
            <UICard as="section" :heading-level="2" title="받는 시간">
              <UIFormField layout="row" label="이메일 요약" description="놓친 알림을 모아서 보냅니다.">
                <UISelect v-model="settings.digest" class="settings-control" :options="digests" />
              </UIFormField>
              <UIFormField layout="row" label="밤에는 쉬기" description="오후 10시부터 오전 8시까지 알리지 않습니다.">
                <UISwitch v-model="settings.quiet" />
              </UIFormField>
            </UICard>
          </template>

          <UICard v-else-if="current === 'members'" as="section" :heading-level="2" title="구성원" :description="`${members.length}명이 함께 쓰고 있습니다.`">
            <UIForm class="settings-invite" v-bind="inviteForm">
              <UIEmailField v-model="inviteEmail" name="email" required aria-label="초대할 이메일" placeholder="name@example.com" />
              <UIFormSubmit :icon="UserPlus">초대</UIFormSubmit>
            </UIForm>
            <ul class="settings-members" aria-label="구성원 목록">
              <li v-for="member in members" :key="member.email">
                <UIAvatar :name="member.name" alt="" />
                <span class="settings-member">
                  <strong>{{ member.name }}</strong>
                  <small>{{ member.email }}</small>
                </span>
                <UIBadge v-if="member.invited">초대 보냄</UIBadge>
                <UISelect class="settings-role" :model-value="member.role" :options="member.role === 'owner' ? roles : roles.slice(1)"
                  :disabled="member.role === 'owner'" :aria-label="`${member.name} 권한`" v-bind="memberHandlers(member)" />
                <UIIconButton :icon="X" variant="ghost" :label="`${member.name} 내보내기`" :disabled="member.role === 'owner'"
                  @click="removeMember(member)" />
              </li>
            </ul>
          </UICard>

          <template v-else>
            <UICard v-for="group in shortcuts" :key="group.group" as="section" :heading-level="2" :title="group.group">
              <dl class="settings-shortcuts">
                <div v-for="item in group.items" :key="item.label"><dt>{{ item.label }}</dt><dd><UIKbd :shortcut="item.keys" /></dd></div>
              </dl>
            </UICard>
          </template>
        </div>
      </UIDashboardPanel>
    </UIDashboard>
  </UIThemeProvider>
</template>

<style scoped>
.workspace-settings { block-size: 100%; }

.settings-shell {
  --opus-dashboard-height: 100cqb;
  --opus-dashboard-sidebar-width: 14rem;

  min-block-size: 100%;
}

.settings-panel { min-block-size: 0; }

.settings-content {
  display: grid;
  gap: var(--opus-space-lg);
  max-inline-size: 46rem;
  margin-inline: auto;
  padding: var(--opus-space-xl) var(--opus-space-lg);
}

.settings-heading h1,
.settings-heading p { margin: 0; }
.settings-heading h1 { font-size: var(--opus-font-size-heading); font-weight: var(--opus-font-weight-semibold); }
.settings-heading p,
.settings-empty,
.settings-member small { color: var(--opus-color-text-muted); }

.settings-empty { margin: 0; padding: var(--opus-space-sm); }

.settings-control { inline-size: 14rem; }

.settings-shortcuts { display: grid; margin: 0; }
.settings-shortcuts > div { display: flex; align-items: center; justify-content: space-between; gap: var(--opus-space-md); }
.settings-shortcuts > div + div { margin-block-start: var(--opus-space-sm); padding-block-start: var(--opus-space-sm); border-block-start: 1px solid var(--opus-color-divider); }
.settings-shortcuts dd { margin: 0; }

.settings-invite { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: var(--opus-space-sm); }

.settings-members { display: grid; margin: var(--opus-space-md) 0 0; padding: 0; list-style: none; }
.settings-members li { display: flex; align-items: center; gap: var(--opus-space-sm); padding-block: var(--opus-space-xs); }
.settings-members li + li { border-block-start: 1px solid var(--opus-color-divider); }
.settings-member { display: grid; flex: 1 1 auto; min-inline-size: 0; overflow-wrap: anywhere; }
.settings-member strong { font-weight: var(--opus-font-weight-medium); }
.settings-member small { font-size: var(--opus-font-size-caption); }
.settings-role { inline-size: 6.5rem; }

@container (inline-size <= 36rem) {
  .settings-control { inline-size: 100%; }
  .settings-members li { flex-wrap: wrap; }
}
</style>
