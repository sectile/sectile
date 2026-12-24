export interface FileMessages {
  /** Placeholder and button of a picker without a selected file. */
  readonly chooseFile: string
  /** Picker button of a card that already holds files. */
  readonly chooseAgain: string
  readonly replaceFile: (name: string) => string
  readonly removeFile: (name: string) => string
  /** Clear control of a selection of several files. */
  readonly clearAll: string
  readonly noFileSelected: string
  /** Name of the selected files of a read-only input and of its file list. */
  readonly selectedFiles: string
  readonly selectedCount: (count: number) => string
  /** Description of a read-only file control. */
  readonly readOnly: string
  /** Shown while files are dragged over a picker. */
  readonly dropFiles: string
  /** Instructions of an empty card picker. */
  readonly dropOrPaste: string
  readonly pickerDisabled: string
  /** Shown when a required file input has no file. */
  readonly fileRequired: string
  readonly errorCountExceeded: string
  readonly errorSizeExceeded: string
  readonly errorTotalSizeExceeded: string
  readonly errorTypeRejected: string
  readonly errorDirectoryRejected: string
  /** Selection error without a more specific message. */
  readonly errorSelection: string
  /** Name of a file list without a `label`. */
  readonly list: string
  /** Name shown for a file list item with a blank name. */
  readonly unnamedFile: string
  /** Title of a thumbnail that opens a preview in the page. */
  readonly preview: string
  /** Title of a thumbnail that opens its preview in a new tab. */
  readonly previewNewTab: string
  readonly previewFile: (name: string) => string
  readonly previewFileNewTab: (name: string) => string
  /** Name of the image and video preview of a file list. */
  readonly previews: string
  readonly download: string
  readonly downloadFile: (name: string) => string
  /** Name of the search region of a text preview. */
  readonly textSearchRegion: string
  /** Label and placeholder of the text preview search field. */
  readonly textSearch: string
  /** Name of the match position of a text preview search. */
  readonly searchResults: string
  readonly noMatches: string
  readonly previousResult: string
  readonly nextResult: string
  readonly textLoading: string
  readonly textLoadFailed: string
  /** Shown when a text preview holds only the start of a file. */
  readonly textTruncated: (kibibytes: number) => string
  readonly emptyFile: string
  readonly wrapLines: string
  readonly copy: string
  readonly copied: string
  readonly copyAgain: string
  /** Title of the text preview copy button. */
  readonly copyPreviewText: string
  readonly retry: string
  readonly retryFile: (name: string) => string
  readonly cancel: string
  readonly upload: string
  /** Name of a single file upload control. */
  readonly fileUpload: string
  readonly uploadFailed: string
  readonly uploadProgress: string
  readonly cancelUpload: string
  readonly cancelFileUpload: (name: string) => string
  readonly fileUploadProgress: (name: string) => string
  readonly statusQueued: string
  readonly statusUploading: string
  readonly statusSucceeded: string
  readonly statusFailed: string
  readonly statusCanceled: string
  /** Name of an upload queue without a `label`. */
  readonly queue: string
  readonly queueCompleted: (completed: number, total: number) => string
  readonly queueError: string
  readonly queueStart: string
  readonly queueCancel: string
  readonly queueReset: string
}

export const fileMessages: FileMessages = {
  chooseFile: 'Choose file',
  chooseAgain: 'Choose again',
  replaceFile: name => `Replace ${name}`,
  removeFile: name => `Remove ${name}`,
  clearAll: 'Clear all files',
  noFileSelected: 'No file selected',
  selectedFiles: 'Selected files',
  selectedCount: count => count === 1 ? '1 file selected' : `${count} files selected`,
  readOnly: 'Read-only',
  dropFiles: 'Drop files here',
  dropOrPaste: 'Drag and drop or paste files.',
  pickerDisabled: 'File selection disabled',
  fileRequired: 'Choose a file.',
  errorCountExceeded: 'Too many files selected.',
  errorSizeExceeded: 'A file exceeds the size limit.',
  errorTotalSizeExceeded: 'The files exceed the total size limit.',
  errorTypeRejected: 'This file type is not allowed.',
  errorDirectoryRejected: 'Choose files, not folders.',
  errorSelection: 'Could not select the files.',
  list: 'Files',
  unnamedFile: 'Unnamed file',
  preview: 'Preview',
  previewNewTab: 'Preview (opens in new tab)',
  previewFile: name => `Preview ${name}`,
  previewFileNewTab: name => `Preview ${name} (opens in new tab)`,
  previews: 'File preview',
  download: 'Download',
  downloadFile: name => `Download ${name}`,
  textSearchRegion: 'Search file text',
  textSearch: 'Search text',
  searchResults: 'Search results',
  noMatches: 'No results',
  previousResult: 'Previous result',
  nextResult: 'Next result',
  textLoading: 'Loading text…',
  textLoadFailed: 'Could not load the text.',
  textTruncated: kibibytes => `Showing the first ${kibibytes} KiB of the file.`,
  emptyFile: 'The file is empty.',
  wrapLines: 'Wrap lines',
  copy: 'Copy',
  copied: 'Copied',
  copyAgain: 'Copy again',
  copyPreviewText: 'Copy preview text',
  retry: 'Retry',
  retryFile: name => `Retry ${name}`,
  cancel: 'Cancel',
  upload: 'Upload',
  fileUpload: 'File upload',
  uploadFailed: 'Upload failed',
  uploadProgress: 'Upload progress',
  cancelUpload: 'Cancel upload',
  cancelFileUpload: name => `Cancel uploading ${name}`,
  fileUploadProgress: name => `Uploading ${name}`,
  statusQueued: 'Queued',
  statusUploading: 'Uploading',
  statusSucceeded: 'Done',
  statusFailed: 'Failed',
  statusCanceled: 'Canceled',
  queue: 'Upload queue',
  queueCompleted: (completed, total) => `${completed} of ${total} done`,
  queueError: 'Could not prepare the upload queue.',
  queueStart: 'Start upload',
  queueCancel: 'Cancel uploads',
  queueReset: 'Reset',
}

export const fileMessagesKo: FileMessages = {
  chooseFile: '파일 선택',
  chooseAgain: '다시 선택',
  replaceFile: name => `${name} 교체`,
  removeFile: name => `${name} 제거`,
  clearAll: '파일 모두 지우기',
  noFileSelected: '선택한 파일 없음',
  selectedFiles: '선택한 파일',
  selectedCount: count => `${count}개 선택됨`,
  readOnly: '읽기 전용',
  dropFiles: '파일을 놓으세요',
  dropOrPaste: '파일을 끌어 놓거나 붙여넣을 수 있어요.',
  pickerDisabled: '파일 선택 비활성화',
  fileRequired: '파일을 선택하세요.',
  errorCountExceeded: '선택할 수 있는 파일 개수를 초과했습니다.',
  errorSizeExceeded: '파일 하나가 허용 용량을 초과했습니다.',
  errorTotalSizeExceeded: '전체 파일 용량이 제한을 초과했습니다.',
  errorTypeRejected: '허용되지 않는 파일 형식입니다.',
  errorDirectoryRejected: '폴더 대신 파일을 선택하세요.',
  errorSelection: '파일을 선택하지 못했습니다.',
  list: '파일 목록',
  unnamedFile: '이름 없는 파일',
  preview: '미리보기',
  previewNewTab: '미리보기 (새 탭)',
  previewFile: name => `${name} 미리보기`,
  previewFileNewTab: name => `${name} 미리보기 (새 탭)`,
  previews: '파일 미리보기',
  download: '다운로드',
  downloadFile: name => `${name} 다운로드`,
  textSearchRegion: '파일 본문 검색',
  textSearch: '본문 검색',
  searchResults: '검색 결과',
  noMatches: '0개',
  previousResult: '이전 결과',
  nextResult: '다음 결과',
  textLoading: '텍스트를 불러오는 중입니다.',
  textLoadFailed: '텍스트를 불러오지 못했습니다.',
  textTruncated: kibibytes => `파일의 처음 ${kibibytes} KiB를 표시합니다.`,
  emptyFile: '파일이 비어 있습니다.',
  wrapLines: '줄바꿈',
  copy: '복사',
  copied: '복사됨',
  copyAgain: '다시 복사',
  copyPreviewText: '미리보기 텍스트 복사',
  retry: '다시 시도',
  retryFile: name => `${name} 다시 시도`,
  cancel: '취소',
  upload: '업로드',
  fileUpload: '파일 업로드',
  uploadFailed: '업로드 실패',
  uploadProgress: '업로드 진행률',
  cancelUpload: '업로드 취소',
  cancelFileUpload: name => `${name} 전송 취소`,
  fileUploadProgress: name => `${name} 전송 진행률`,
  statusQueued: '대기',
  statusUploading: '전송 중',
  statusSucceeded: '완료',
  statusFailed: '실패',
  statusCanceled: '취소됨',
  queue: '파일 전송 대기열',
  queueCompleted: (completed, total) => `${completed} / ${total} 완료`,
  queueError: '전송 대기열을 준비하지 못했습니다.',
  queueStart: '전송 시작',
  queueCancel: '전송 취소',
  queueReset: '초기화',
}
