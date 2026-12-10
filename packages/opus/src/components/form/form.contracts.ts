import type { FormSubmitHandler } from '@sectile/vue/form'

/** 검증된 값과 제출 제어 객체를 담은 제출 이벤트를 받아 처리합니다. 성공 결과나 표시할 오류를 반환할 수 있습니다. */
export type FormSubmissionHandler<Values extends object> = FormSubmitHandler<Values>
