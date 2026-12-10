import { router } from 'expo-router';
import { Button } from './button';
import { EmptyState } from './empty-state';

export function SignInPrompt({ title, description }: { title: string; description: string }) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={<Button label="Entrar ou criar conta" onPress={() => router.push('/entrar')} />}
    />
  );
}
