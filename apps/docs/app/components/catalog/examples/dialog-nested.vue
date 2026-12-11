<template>
  <UIDialog>
    <UIDialogTrigger as-child>
      <UIButton variant="outline">첫 번째 창 열기</UIButton>
    </UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent class="outer-dialog">
        <UIDialogTitle>첫 번째 대화상자</UIDialogTitle>
        <WireframePlaceholder block size="lg" />
        <template #actions>
          <UIDialog>
            <UIDialogTrigger as-child>
              <UIButton variant="outline">두 번째 창 열기</UIButton>
            </UIDialogTrigger>
            <UIDialogPortal>
              <UIDialogOverlay />
              <UIDialogContent class="middle-dialog">
                <UIDialogTitle>두 번째 대화상자</UIDialogTitle>
                <WireframePlaceholder block size="lg" />
                <template #actions>
                  <UIDialog>
                    <UIDialogTrigger as-child>
                      <UIButton variant="outline">세 번째 창 열기</UIButton>
                    </UIDialogTrigger>
                    <UIDialogPortal>
                      <UIDialogOverlay />
                      <UIDialogContent class="inner-dialog">
                        <UIDialogTitle>세 번째 대화상자</UIDialogTitle>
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
