import { href, useRoute } from './router';
import { Settings } from './screens/Settings';

export function App() {
  const route = useRoute();
  // Screens other than Settings arrive in later tasks; until then they show the home placeholder.
  return (
    <div class="app">
      <header class="topbar">
        <a class="brand" href={href({ name: 'home' })}>Học từ vựng</a>
        <a class="gear" href={href({ name: 'settings' })} aria-label="Cài đặt">⚙</a>
      </header>
      <main>
        {route.name === 'settings' ? <Settings /> : <p>Trang chủ sẽ có ở bước sau.</p>}
      </main>
    </div>
  );
}
