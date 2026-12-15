import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type WorkoutSuggestion = { title: string; reason?: string; focus?: string };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ suggestions: WorkoutSuggestion[] }>(`/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`)
      .then((data) => setSuggestions(data.suggestions))
      .catch(() => setError('Unable to load workout suggestions'))
      .finally(() => setLoading(false));
  }, []);

  return <section><h2>Workout suggestions</h2>{loading ? <p role="status">Loading workout suggestions...</p> : error ? <p role="alert">{error}</p> : suggestions.length === 0 ? <p>No workout suggestions found.</p> : <ul>{suggestions.map((workout, index) => <li key={index}>{workout.title}{workout.reason ? ` - ${workout.reason}` : ''}</li>)}</ul>}</section>;
}
