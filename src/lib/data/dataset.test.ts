import { describe, expect, it } from 'vitest';
import {
  DATASET_SEED,
  PROJECT_COUNT,
  createInitialLocations,
  generateDataset,
} from './dataset';

describe('local dataset generator', () => {
  it('produces the full 12,000-project dataset with unique ids and valid groups', () => {
    const dataset = generateDataset();
    expect(dataset.projects).toHaveLength(PROJECT_COUNT);
    expect(PROJECT_COUNT).toBe(12000);
    expect(dataset.groups.length).toBeGreaterThanOrEqual(12);

    const ids = new Set(dataset.projects.map((project) => project.id));
    expect(ids.size).toBe(PROJECT_COUNT);

    const groupIds = new Set(dataset.groups.map((group) => group.id));
    for (const project of dataset.projects) {
      expect(groupIds.has(project.groupId)).toBe(true);
      expect(['P0', 'P1', 'P2']).toContain(project.priority);
      expect(project.name.length).toBeGreaterThan(2);
      expect(project.code).toMatch(/^[A-Z0-9]+-\d{4}$/);
    }
  });

  it('is deterministic for a fixed seed', () => {
    const a = generateDataset(DATASET_SEED, 2000);
    const b = generateDataset(DATASET_SEED, 2000);
    expect(a.projects.map((p) => p.id)).toEqual(b.projects.map((p) => p.id));
    expect(a.projects.map((p) => p.name)).toEqual(b.projects.map((p) => p.name));
    expect(createInitialLocations(a.projects)).toEqual(createInitialLocations(b.projects));
  });

  it('places every project on exactly one side with both columns populated', () => {
    const dataset = generateDataset();
    const locations = createInitialLocations(dataset.projects);
    expect(Object.keys(locations)).toHaveLength(PROJECT_COUNT);
    const sides = new Set(Object.values(locations));
    expect(sides.has('left')).toBe(true);
    expect(sides.has('right')).toBe(true);
    const rightCount = Object.values(locations).filter((side) => side === 'right').length;
    expect(rightCount).toBeGreaterThan(1500);
    expect(rightCount).toBeLessThan(3500);
  });
});
