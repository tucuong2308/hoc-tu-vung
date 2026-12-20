import { href, useRoute, type Route } from './router';
import { Icon } from './components/Icon';
import { Settings } from './screens/Settings';
import { Home } from './screens/Home';
import { LessonView } from './screens/LessonView';
import { Flashcards } from './screens/Flashcards';
import { Matching } from './screens/Matching';
import { Spelling } from './screens/Spelling';
import { Pronounce } from './screens/Pronounce';

const TITLES: Record<Exclude<Route['name'], 'home'>, string> = {
  settings: 'Cài đặt',
  review: 'Ôn tập hôm nay',
  lesson: 'Bài học',
  cards: 'Flashcard',
  match: 'Nối từ',
  spell: 'Nghe-viết',
  speak: 'Phát âm',
};

function TopBar({ route }: { route: Route }) {
  const parent: Route = route.name === 'cards' || route.name === 'match' || route.name === 'spell' || route.name === 'speak'
    ? { name: 'lesson', id: route.id }
    : { name: 'home' };
  return (
    <header class="topbar">
      <div class="mx-auto flex h-14 w-full max-w-xl items-center gap-1 px-2">
        {route.name === 'home' ? (
          <>
            <a class="flex-1 px-2 text-lg font-bold" href={href({ name: 'home' })}>Học từ vựng</a>
            <a class="grid size-11 place-items-center" href={href({ name: 'settings' })} aria-label="Cài đặt">
              <Icon name="icon-[lucide--settings]" class="size-6" />
            </a>
          </>
        ) : (
          <>
            <a class="grid size-11 place-items-center" href={href(parent)} aria-label="Quay lại">
              <Icon name="icon-[lucide--chevron-left]" class="size-7" />
            </a>
            <h1 class="text-lg font-bold">{TITLES[route.name]}</h1>
          </>
        )}
      </div>
    </header>
  );
}

export function App() {
  const route = useRoute();
  return (
    <div class="app">
      <TopBar route={route} />
      <main class="page">
        {route.name === 'settings' ? <Settings />
          : route.name === 'lesson' ? <LessonView lessonId={route.id} />
          : route.name === 'review' ? <Flashcards />
          : route.name === 'cards' ? <Flashcards lessonId={route.id} />
          : route.name === 'match' ? <Matching lessonId={route.id} />
          : route.name === 'spell' ? <Spelling lessonId={route.id} />
          : route.name === 'speak' ? <Pronounce lessonId={route.id} />
          : <Home />}
      </main>
    </div>
  );
}
