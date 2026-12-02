<script lang="ts">
  import { statusLabel } from '../format';
  import type { MetricStatus, RunStatus } from '../types';

  let { status }: { status: MetricStatus | RunStatus } = $props();
</script>

<span class="badge {status}">{statusLabel(status as MetricStatus)}</span>
