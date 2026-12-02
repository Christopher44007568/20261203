import './json-viewer.js';
import type { JsonViewer } from './json-viewer.js';

function generateSample(userCount: number): string {
  const departments = ['engineering', 'design', 'sales', 'support', 'hr'];
  const users = [];
  for (let i = 0; i < userCount; i++) {
    users.push({
      id: 10000 + i,
      name: `user_${i}`,
      email: `user_${i}@example.com`,
      active: i % 7 !== 0,
      score: Math.round(Math.sin(i) * 10000) / 100,
      department: departments[i % departments.length],
      tags: [`tag-${i % 13}`, `group-${i % 5}`, i % 3 === 0 ? 'vip' : 'std'],
      address: {
        city: `City-${i % 40}`,
        zip: String(100000 + (i % 89999)),
        geo: { lat: 30 + (i % 100) / 100, lng: 120 + (i % 100) / 100 },
      },
      friends: [
        { id: 10000 + ((i + 1) % userCount), nick: `pal_${i}_a` },
        { id: 10000 + ((i + 7) % userCount), nick: `pal_${i}_b` },
      ],
      lastLogin: i % 11 === 0 ? null : `2026-11-${String((i % 28) + 1).padStart(2, '0')}T08:00:00Z`,
    });
  }
  return JSON.stringify(
    {
      meta: { version: 3, generated: '2026-12-03T00:00:00Z', count: userCount },
      config: { pageSize: 50, features: { search: true, edit: true, beta: null } },
      users,
    },
    null,
    2,
  );
}

const viewer = window.document.querySelector<JsonViewer>('json-viewer')!;
viewer.addEventListener('request-sample', () => {
  viewer.loadJson(generateSample(3000));
});
viewer.loadJson(generateSample(3000));
