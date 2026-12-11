export const actionEventPaths = [
  {
    label: '보고서 준비',
    rows: [
      [{ id: 'start', name: 'status', detail: '실행을 시작해 pending으로 전환' }],
      [
        { id: 'succeeded', name: 'status', detail: '성공하면 detail.result에 파일명 전달' },
        { id: 'failed', name: 'status', detail: '실패하면 detail.error 전달' },
        { id: 'canceled', name: 'status', detail: '취소하면 idle로 돌아감' },
      ],
    ],
  },
  {
    label: '구독할 보고서 바꾸기',
    rows: [[{ id: 'target', name: 'update:modelValue', detail: '새 작업에 연결하고 결과 표시를 비움' }]],
  },
]

export const dialogEventPaths = [
  {
    label: '대화상자 열고 닫기',
    rows: [
      [{ id: 'open', name: 'update:open', detail: 'true를 받아 대화상자 열기' }],
      [{ id: 'request', name: 'closeRequest', detail: '닫기를 요청한 이유 전달' }],
      [{ id: 'close', name: 'update:open', detail: 'false를 받아 닫힘 상태로 갱신' }],
      [{ id: 'complete', name: 'afterClose', detail: '닫기 전환이 끝난 뒤 전달' }],
    ],
  },
  {
    label: '대화상자 바깥 누르기',
    rows: [[{ id: 'outside', name: 'interactOutside', detail: '바깥을 누른 이벤트를 전달한 뒤 닫기 요청' }]],
  },
]

export const projectEventPaths = [
  {
    label: '목록을 열고 프로젝트 선택',
    rows: [
      [{ id: 'expanded', name: 'update:expanded', detail: '열림 여부를 boolean으로 전달' }],
      [{ id: 'project', name: 'select', detail: 'value에 프로젝트 이름을 받아 목록 닫기' }],
    ],
  },
]

export const formEventPaths = [
  {
    label: '스키마로 입력값 검증',
    rows: [
      [{ id: 'native', name: '@submit', detail: '제출이 시작되면 네이티브 SubmitEvent 받기' }],
      [{ id: 'state', name: 'state', detail: '검증과 제출의 이전 상태 및 현재 상태 전달' }],
      [
        { id: 'submit', name: ':submit', detail: 'values.quantity에 검증한 숫자 전달' },
        { id: 'invalid', name: 'state', detail: 'validation.status → invalid' },
      ],
    ],
  },
  {
    label: '폼 초기화',
    rows: [[{ id: 'reset', name: 'reset', detail: '입력값과 제출 결과를 초기화' }]],
  },
]
