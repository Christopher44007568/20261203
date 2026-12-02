import { FacetAppElement } from './facetApp';
import { FacetCardElement } from './facetCard';
import { ResultTableElement } from './resultTable';

export function registerComponents(): void {
  const registry = [
    ['facet-app', FacetAppElement],
    ['facet-card', FacetCardElement],
    ['result-table', ResultTableElement]
  ] as const;
  for (const [name, constructor] of registry) {
    if (!customElements.get(name)) {
      customElements.define(name, constructor);
    }
  }
}
