<template>
  <UIDialog>
    <UIDialogTrigger as-child>
      <UIButton variant="outline">프로젝트 설정</UIButton>
    </UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent class="outer-dialog">
        <UIDialogTitle>프로젝트 설정</UIDialogTitle>
        <WireframePlaceholder block size="lg" />
        <template #actions>
          <UIDialog>
            <UIDialogTrigger as-child>
              <UIButton variant="outline">멤버 초대</UIButton>
            </UIDialogTrigger>
            <UIDialogPortal>
              <UIDialogOverlay />
              <UIDialogContent class="middle-dialog">
                <UIDialogTitle>멤버 초대</UIDialogTitle>
                <WireframePlaceholder block size="lg" />
                <template #actions>
                  <UIDialog>
                    <UIDialogTrigger as-child>
                      <UIButton variant="outline">역할별 권한 보기</UIButton>
                    </UIDialogTrigger>
                    <UIDialogPortal>
                      <UIDialogOverlay />
                      <UIDialogContent class="inner-dialog">
                        <UIDialogTitle>역할별 권한</UIDialogTitle>
                        <WireframePlaceholder block size="lg" />
                      </UIDialogContent>
                    </UIDialogPortal>
                  </UIDialog>
                </template>
              </UIDialogContent>
            </UIDialogPortal>
          </UIDialog>
        </template>
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>

<style scoped>
.outer-dialog { inline-size: min(40rem, calc(100dvw - 2rem)); }
.middle-dialog { inline-size: min(31rem, calc(100dvw - 3rem)); }
.inner-dialog { inline-size: min(22rem, calc(100dvw - 4rem)); }
</style>
