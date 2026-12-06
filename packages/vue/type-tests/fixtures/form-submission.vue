<script setup lang="ts">
import { FormRoot, defineFormSubmission, type FormCompositionDiagnostic } from '@sectile/vue/form';

function acceptDiagnostics(diagnostics: readonly FormCompositionDiagnostic[]): void {
  const field: string | undefined = diagnostics[0]?.fieldId;
  void field;
}

const schema = {
  '~standard': {
    version: 1 as const,
    vendor: 'sectile-sfc-fixture',
    types: undefined as unknown as {
      readonly input: { readonly email: string };
      readonly output: { readonly userId: number; readonly email: string };
    },
    validate: (_value: unknown) => ({
      value: { userId: 7, email: 'release@sectile.dev' },
    }),
  },
};

const submission = defineFormSubmission({
  schema,
  onSubmit: ({ values, reinitialize }) => {
    values.userId satisfies number;
    values.email satisfies string;
    reinitialize({ preserve: { touched: true } });
    if (values.userId === 0) {
      return {
        ok: false as const,
        failure: { message: 'Please try again.' },
        issues: [{
          message: 'Check the account.',
          relatedPaths: ['email'],
        }],
      };
    }
    return { ok: true as const };
  },
});

defineFormSubmission({
  schema,
  onSubmit: ({ values }) => {
    // @ts-expect-error Schema output userId is numeric in SFC consumers too.
    values.userId satisfies string;
  },
});
</script>

<template>
  <FormRoot v-bind="submission" @diagnostics-change="acceptDiagnostics">
    <button type="submit">Save</button>
  </FormRoot>
</template>
