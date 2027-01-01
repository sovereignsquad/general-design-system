import { useState } from 'react';
import {
  AuthShell,
  BodyText,
  GdsDocumentTitle,
  GdsDocumentTitleProvider,
  GdsEntryLayout,
  GdsInlineLink,
  GdsStack,
  GdsWizardStepper,
  PageTitle,
  PasswordInput,
  SemanticButton,
  TextInput,
} from '@sovereignsquad/gds-core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { getSiteRouteLabel } from './site-copy';
import { publicSiteRoutes } from './site-routes';

const LIVE_PROOFS = publicSiteRoutes.find((route) => route.id === 'live-proofs')!;

const QUESTIONS = [
  { id: 'role', title: 'What do you work on?' },
  { id: 'device', title: 'Which device do you use most?' },
  { id: 'text', title: 'Which text size do you prefer?' },
];

function SignIn({ onContinue }: { onContinue: () => void }) {
  const { locale } = useGdsTranslation();
  return (
    <AuthShell
      title="Sign in"
      description="This is a demonstration. Nothing you enter is sent."
      explanation={(
        <GdsStack gap="sm">
          <BodyText>On an upright phone, this text is above the form.</BodyText>
          <BodyText>On every wider screen, it is beside the form.</BodyText>
        </GdsStack>
      )}
      footer={<GdsInlineLink href={`/general-design-system${LIVE_PROOFS.path}`}>{getSiteRouteLabel(LIVE_PROOFS.id, LIVE_PROOFS.label, locale)}</GdsInlineLink>}
      safeArea="all"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onContinue();
        }}
      >
        <GdsStack gap="md">
          <TextInput label="Email" size="md" autoComplete="off" />
          <PasswordInput label="Password" size="md" autoComplete="off" />
          <SemanticButton type="submit" action="login" />
        </GdsStack>
      </form>
    </AuthShell>
  );
}

function Questions({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const question = QUESTIONS[step];
  const last = step === QUESTIONS.length - 1;
  return (
    <GdsEntryLayout
      component="main"
      height="screen"
      safeArea="all"
      explanation={(
        <>
          <PageTitle>Three short questions</PageTitle>
          <BodyText>This text stays in place while the questions change.</BodyText>
        </>
      )}
    >
      <GdsWizardStepper
        ariaLabel="Three short questions"
        steps={QUESTIONS}
        activeStep={step}
        stepNavigation="none"
        titleOrder={2}
        focusTitle
        onStepChange={setStep}
        onSaveNext={() => (last ? onFinish() : setStep(step + 1))}
      >
        <TextInput
          label="Your answer"
          size="md"
          value={answers[question.id] ?? ''}
          onChange={(event) => setAnswers({ ...answers, [question.id]: event.currentTarget.value })}
        />
      </GdsWizardStepper>
    </GdsEntryLayout>
  );
}

/** A sign-in page and a questionnaire that set their explanation beside the form. */
export function FullScreenSignInPage() {
  const [signedIn, setSignedIn] = useState(false);
  return (
    <GdsDocumentTitleProvider suffix="General Design System">
      <GdsDocumentTitle title="Full-Screen Sign-In" />
      {signedIn ? <Questions onFinish={() => setSignedIn(false)} /> : <SignIn onContinue={() => setSignedIn(true)} />}
    </GdsDocumentTitleProvider>
  );
}
