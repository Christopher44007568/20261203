import assert from 'node:assert'
import { simulateUpdate, store, undo, refreshNext } from '../src/store/console'

assert.ok(store.keys.every((k) => k.state === 'fresh'))
assert.strictEqual(store.queue.length, 0)

simulateUpdate('order')
const summary = store.keys.find((k) => k.id === 'k-order-summary')!
assert.strictEqual(summary.state, 'invalidated')
assert.strictEqual(summary.hitCount, 1, 'shared key invalidated only once')

const staleViews = store.views.filter((v) => v.state === 'stale').map((v) => v.id)
assert.deepStrictEqual(staleViews.sort(), ['v-dashboard', 'v-order', 'v-profile'])
assert.strictEqual(store.queue.length, 3)

const home = store.views.find((v) => v.id === 'v-home')!
assert.strictEqual(home.state, 'idle')
assert.deepStrictEqual(home.staleBy, [])

undo()
assert.ok(store.keys.every((k) => k.state === 'fresh'))
assert.ok(store.views.every((v) => v.state === 'idle' && v.staleBy.length === 0))
assert.strictEqual(store.queue.length, 0)
assert.strictEqual(summary.hitCount, 0)

undo()

simulateUpdate('user')
simulateUpdate('category')
assert.strictEqual(store.history.length, 2)
undo()
const profile = store.views.find((v) => v.id === 'v-profile')!
assert.strictEqual(profile.state, 'stale')
undo()
assert.ok(store.views.every((v) => v.state === 'idle'))

simulateUpdate('product')
const before = store.queue.length
refreshNext()
assert.strictEqual(store.queue.length, before - 1)
undo()
assert.strictEqual(store.queue.length, 0)

console.log('smoke test passed')
