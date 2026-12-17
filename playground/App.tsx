import { version } from '../src'

export function App() {
  return (
    <main className="ramis-root ramis:isolate">
      <h1>Ramis.js</h1>
      <p>Development playground · v{version}</p>
    </main>
  )
}
