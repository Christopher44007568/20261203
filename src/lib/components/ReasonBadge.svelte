<script lang="ts">
  import type { PauseReason } from '../pauser/types';
  import { reasonLabel } from '../format';

  let { reason }: { reason: PauseReason } = $props();
</script>

<span class="badge {reason}">
  <span class="dot"></span>
  {reasonLabel[reason] ?? reason}
</span>
