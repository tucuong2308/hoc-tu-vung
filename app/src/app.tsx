import { href, useRoute } from './router';
import { Settings } from './screens/Settings';
import { Home } from './screens/Home';
import { LessonView } from './screens/LessonView';
import { Flashcards } from './screens/Flashcards';
import { Matching } from './screens/Matching';
import { Spelling } from './screens/Spelling';
import { Pronounce } from './screens/Pronounce';

export function App() {
  const route = useRoute();
  // Other screens arrive in later tasks; until then they show a placeholder.
  return (
    <div class="app">
      <header class="topbar">
        <a class="brand" href={href({ name: 'home' })}>Học từ vựng</a>
        <a class="gear" href={href({ name: 'settings' })} aria-label="Cài đặt">⚙</a>
      </header>
      <main>
        {route.name === 'settings' ? <Settings />
          : route.name === 'lesson' ? <LessonView lessonId={route.id} />
          : route.name === 'review' ? <Flashcards />
          : route.name === 'cards' ? <Flashcards lessonId={route.id} />
          : route.name === 'match' ? <Matching lessonId={route.id} />
          : route.name === 'spell' ? <Spelling lessonId={route.id} />
          : route.name === 'speak' ? <Pronounce lessonId={route.id} />
          : route.name === 'home' ? <Home />
          : <p>Màn hình này sẽ có ở bước sau.</p>}
      </main>
    </div>
  );
}
