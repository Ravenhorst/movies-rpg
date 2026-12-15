import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat, RESPAWN_DELAY} from '../src/combat.js';
import {patrolStarts} from '../src/characters/enemies.js';
import {goal, entrance} from '../src/characters/david.js';
import {roomColliders, isBlocked, walkLimit} from '../src/room.js';
import {makeNavigator} from '../src/navigation.js';

test('Demo ends after exactly ten enemies, including the original patrol', () => {
  const spawnPoints = patrolStarts();
  let spawned = spawnPoints.length;
  assert.equal(spawned, 3);
  const combat = createCombat({spawnPoints, spawnLimit: goal, onEnemyChange(e) {
    if (e.alive) spawned++;
  }});
  for (let i = 1; i <= 10; i++) {
    const target = combat.enemies.find(e => e.alive);
    assert.ok(target);
    combat.slash(target, 0);
    assert.equal(combat.defeated, i);
    combat.update(RESPAWN_DELAY + 1, {x: 0, z: -5});
  }
  combat.update(60, {x: 4, z: 4});
  assert.equal(spawned, 10);
  assert.ok(combat.enemies.every(e => !e.alive));
});

test('David can walk to the player even by the walls and fire', () => {
  const walls = roomColliders();
  const blocked = (x,z) => isBlocked(walls,x,z);
  const {clear} = makeNavigator(blocked, 6.5);
  for (let i = -16; i <= 16; i++) {
    for (let j = -16; j <= 16; j++) {
      const x = i * walkLimit / 16, z = j * walkLimit / 16;
      if (blocked(x,z)) continue;
      const start = entrance({x,z}, .73, clear);
      assert.ok(start, JSON.stringify({x,z}));
      assert.equal(Math.abs(start.x)+Math.abs(start.z),6.36);
      assert.ok(start.x===0 || start.z===0);
      assert.ok(clear(start, {x,z}));
      assert.ok(Math.hypot(start.x-x,start.z-z) > 2.5);
    }
  }
});
