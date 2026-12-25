import { Header } from '@/components/header';
import { TaskPage } from '@/components/task-page';

export default function Home() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 sm:py-10">
      <Header />
      <main>
        <TaskPage />
      </main>
    </div>
  );
}
