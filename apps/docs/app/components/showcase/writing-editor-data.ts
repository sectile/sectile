export interface WritingFile {
  id: string
  folder: string
  name: string
  text: string
}

export const folders = [
  { id: 'release', label: '출시 준비' },
  { id: 'guide', label: '사용 안내' },
] as const

export const writingFiles: readonly WritingFile[] = [
  {
    id: 'notes', folder: 'release', name: '출시 노트.md', text: `# 2.4 출시 노트

이번 버전은 예약 화면을 새로 만들었습니다. 몇일 동안 비어 있는 시간을 한 화면에서 볼 수 있습니다.

## 새로운 기능

- 달력에서 여러 날을 끌어 한 번에 고릅니다.
- 예약을 옮기면 손님에게 바뀐 시간을 알립니다.
- 직원마다 쉬는 시간을 따로 정합니다.

## 고친 문제

- 자정을 넘는 예약이 다음 날 목록에서 빠지던 문제를 고쳤습니다.
- 인쇄한 일정표에서 마지막 줄이 잘리던 문제를 고쳤습니다.

## 배포 전에 할 일

- [x] 바뀐 화면의 안내 문구 확인
- [ ] 도움말 화면 사진 교체
- [ ] 손님에게 보낼 안내 메일 검토
`,
  },
  {
    id: 'mail', folder: 'release', name: '안내 메일.md', text: `# 새 예약 화면을 소개합니다

안녕하세요. 모루 스튜디오입니다.

다음 주 월요일부터 예약 화면이 바뀝니다. 지금까지 남긴 예약은 그대로 유지됩니다.

- [ ] 보내는 날짜 확정
- [ ] 문의 받을 주소 확인
`,
  },
  {
    id: 'start', folder: 'guide', name: '시작하기.md', text: `# 시작하기

## 첫 예약 만들기

1. 달력에서 날짜를 고릅니다.
2. 비어 있는 시간을 누릅니다.
3. 손님 이름과 연락처를 적고 저장합니다.

예약을 저장하면 손님에게 확인 문자를 보냅니다.
`,
  },
  {
    id: 'roles', folder: 'guide', name: '권한.md', text: `# 권한

소유자는 결제와 구성원을 관리합니다. 편집 권한이 있으면 예약을 만들고 옮길 수 있습니다.

보기 권한의 역활은 일정 확인입니다.
`,
  },
]

const corrections = [['몇일', '며칠'], ['역활', '역할'], ['됬', '됐'], ['어의없', '어이없']] as const

export interface AssistantAnswer {
  text: string
  list?: readonly string[]
  /** The whole text after the change that the answer suggests. */
  change?: string
}

/** The answers of the sample. They read the open file, so an edit changes them. */
export const assistantCommands = [
  { id: 'todo', label: '할 일 찾기' },
  { id: 'outline', label: '목차 만들기' },
  { id: 'spelling', label: '맞춤법 보기' },
] as const
export type AssistantCommand = (typeof assistantCommands)[number]['id']

export function answer(command: AssistantCommand, text: string): AssistantAnswer {
  const lines = text.split('\n')
  if (command === 'todo') {
    const list = lines.filter(line => line.startsWith('- [ ] ')).map(line => line.slice(6))
    return list.length ? { text: `남은 할 일이 ${list.length}개 있습니다.`, list } : { text: '남은 할 일이 없습니다.' }
  }
  if (command === 'outline') {
    const list = lines.filter(line => /^#{1,3} /u.test(line)).map(line => line.replace(/^#+ /u, ''))
    return list.length ? { text: '이 문서는 다음 순서로 되어 있습니다.', list } : { text: '제목이 없는 문서입니다.' }
  }
  const wrong = corrections.filter(([before]) => text.includes(before))
  if (!wrong.length) return { text: '고칠 곳을 찾지 못했습니다.' }
  return {
    text: '이렇게 고치는 것이 좋겠습니다.',
    list: wrong.map(([before, after]) => `${before} → ${after}`),
    change: wrong.reduce((result, [before, after]) => result.replaceAll(before, after), text),
  }
}
