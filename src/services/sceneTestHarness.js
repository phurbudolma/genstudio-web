/**
 * Scene command test harness. Exposes window.__scene for
 * testing commands directly without going through the AI.
 *
 * Usage from browser console:
 *   __scene.inspect()                          — dump all scene state
 *   __scene.exec('add_object', {name:'Foo', geometry:'cone', color:'red', position:[3,0,3]})
 *   __scene.exec('update_object', {id:'demo-sphere', geometry:'cone'})
 *   __scene.exec('update_object', {id:'demo-cube', color:'purple'})
 *   __scene.exec('move_object', {id:'demo-sphere', position:[5,0,0]})
 *   __scene.exec('remove_object', {id:'<uuid>'})
 *   __scene.simulateAI("On it!\n```scene-command\n[{...}]\n```")
 *   __scene.demoRefs()                         — show registered demo refs
 *   __scene.runTests()                         — run full automated test suite
 */
import { useStore } from '../store/useStore';
import { parseCommands, resolveColor } from './commandParser';
import { executeAiResponse } from './commandExecutor';
import { getDemoRef, isDemoObject, isDemoModified, updateDemoObject } from './sceneRegistry';

function getStoreSnapshot() {
  const s = useStore.getState();
  return {
    objects: s.objects.map((o) => ({
      id: o.id,
      name: o.name,
      type: o.type,
      geometry: o.geometry,
      color: o.color,
      position: o.position,
      scale: o.scale,
      groupId: o.groupId,
    })),
    groups: s.groups,
    selectedPrimitiveId: s.selectedPrimitiveId,
    selectedGroupId: s.selectedGroupId,
    insideGroupId: s.insideGroupId,
    isAiThinking: s.isAiThinking,
    chatMessageCount: s.chatMessages.length,
    suggestions: s.suggestions,
  };
}

function inspectDemoRef(id) {
  const ref = getDemoRef(id);
  if (!ref) return { id, registered: false };
  return {
    id,
    registered: true,
    modified: isDemoModified(id),
    isMesh: !!ref.isMesh,
    geometryType: ref.geometry?.type || 'unknown',
    position: [ref.position.x, ref.position.y, ref.position.z],
    scale: [ref.scale.x, ref.scale.y, ref.scale.z],
    materialColor: ref.material?.color
      ? '#' + ref.material.color.getHexString()
      : 'N/A',
  };
}

function inspectAllDemoRefs() {
  const ids = ['demo-platform', 'demo-cube', 'demo-sphere', 'demo-torus'];
  return ids.map(inspectDemoRef);
}

function inspect() {
  const store = getStoreSnapshot();
  const demos = inspectAllDemoRefs();
  console.group('🎬 Scene State');
  console.log('Store objects:', store.objects);
  console.log('Selected:', store.selectedPrimitiveId);
  console.log('Suggestions:', store.suggestions);
  console.table(demos);
  console.groupEnd();
  return { store, demos };
}

function exec(action, params) {
  console.log(`⚡ Executing: ${action}`, params);
  const before = inspect();
  executeAiResponse(
    `\`\`\`scene-command\n${JSON.stringify([{ action, params }])}\n\`\`\``
  );
  const after = inspect();
  return { before, after };
}

function simulateAI(rawResponseText) {
  console.log('🤖 Simulating AI response:', rawResponseText.substring(0, 100) + '...');
  const { displayText, commands, suggestions } = parseCommands(rawResponseText);
  console.log('Parsed commands:', commands);
  console.log('Parsed suggestions:', suggestions);
  console.log('Display text:', displayText);
  const result = executeAiResponse(rawResponseText);
  console.log('After execution:');
  inspect();
  return result;
}

function testParser() {
  const results = [];

  // Test 1: Basic command parsing
  const t1 = parseCommands('Hello!\n```scene-command\n[{"action":"add_object","params":{"name":"Cube"}}]\n```\nDone.');
  results.push({
    test: 'Parse add_object',
    pass: t1.commands.length === 1 && t1.commands[0].action === 'add_object',
    detail: t1,
  });

  // Test 2: Multiple commands
  const t2 = parseCommands('```scene-command\n[{"action":"add_object","params":{"name":"A"}},{"action":"add_object","params":{"name":"B"}}]\n```');
  results.push({
    test: 'Parse multiple commands in one block',
    pass: t2.commands.length === 2,
    detail: t2,
  });

  // Test 3: Display text stripped
  const t3 = parseCommands('On it!\n```scene-command\n[{"action":"add_object","params":{}}]\n```\nDone.');
  results.push({
    test: 'Display text strips command blocks',
    pass: !t3.displayText.includes('scene-command') && t3.displayText.includes('On it!'),
    detail: { displayText: t3.displayText },
  });

  // Test 4: Suggestions parsing
  const t4 = parseCommands('Done.\n```scene-suggestions\n[{"object_id":"abc","items":[{"label":"Bigger","prefill":"Make it "}]}]\n```');
  results.push({
    test: 'Parse suggestions',
    pass: t4.suggestions.length === 1 && t4.suggestions[0].object_id === 'abc',
    detail: t4,
  });

  // Test 5: Color resolver
  results.push({ test: 'resolveColor("red")', pass: resolveColor('red') === '#e05a5a', detail: resolveColor('red') });
  results.push({ test: 'resolveColor("black")', pass: resolveColor('black') === '#1a1a1e', detail: resolveColor('black') });
  results.push({ test: 'resolveColor("#ff0000")', pass: resolveColor('#ff0000') === '#ff0000', detail: resolveColor('#ff0000') });

  return results;
}

function testExecutor() {
  const results = [];
  const store = useStore.getState();

  // Clear any existing test objects
  store.objects.filter((o) => o.name.startsWith('TEST_')).forEach((o) => store.removeObject(o.id));

  // Test: add_object
  const beforeAdd = store.objects.length;
  executeAiResponse('```scene-command\n[{"action":"add_object","params":{"name":"TEST_cube","geometry":"box","color":"red","position":[10,0,10]}}]\n```');
  const afterAdd = useStore.getState().objects;
  const added = afterAdd.find((o) => o.name === 'TEST_cube');
  results.push({
    test: 'add_object creates store object',
    pass: !!added && added.geometry === 'box' && added.color === '#e05a5a',
    detail: added,
  });

  // Test: update_object (color)
  if (added) {
    executeAiResponse(`\`\`\`scene-command\n[{"action":"update_object","params":{"id":"${added.id}","color":"green"}}]\n\`\`\``);
    const updated = useStore.getState().objects.find((o) => o.id === added.id);
    results.push({
      test: 'update_object changes color in store',
      pass: updated?.color === '#4a9e7a',
      detail: { expected: '#4a9e7a', got: updated?.color },
    });
  }

  // Test: update_object (geometry)
  if (added) {
    executeAiResponse(`\`\`\`scene-command\n[{"action":"update_object","params":{"id":"${added.id}","geometry":"cone"}}]\n\`\`\``);
    const updated = useStore.getState().objects.find((o) => o.id === added.id);
    results.push({
      test: 'update_object changes geometry in store',
      pass: updated?.geometry === 'cone',
      detail: { expected: 'cone', got: updated?.geometry },
    });
  }

  // Test: move_object
  if (added) {
    executeAiResponse(`\`\`\`scene-command\n[{"action":"move_object","params":{"id":"${added.id}","position":[5,0,5]}}]\n\`\`\``);
    const updated = useStore.getState().objects.find((o) => o.id === added.id);
    results.push({
      test: 'move_object changes position',
      pass: JSON.stringify(updated?.position) === JSON.stringify([5, 0, 5]),
      detail: { expected: [5, 0, 5], got: updated?.position },
    });
  }

  // Test: remove_object
  if (added) {
    executeAiResponse(`\`\`\`scene-command\n[{"action":"remove_object","params":{"id":"${added.id}"}}]\n\`\`\``);
    const removed = useStore.getState().objects.find((o) => o.id === added.id);
    results.push({
      test: 'remove_object deletes from store',
      pass: !removed,
      detail: { found: !!removed },
    });
  }

  // Test: demo object color change
  const demoSphere = getDemoRef('demo-sphere');
  if (demoSphere) {
    const colorBefore = '#' + demoSphere.material.color.getHexString();
    executeAiResponse('```scene-command\n[{"action":"update_object","params":{"id":"demo-sphere","color":"#ff0000"}}]\n```');
    const colorAfter = '#' + demoSphere.material.color.getHexString();
    results.push({
      test: 'update_object changes demo sphere color',
      pass: colorAfter === '#ff0000',
      detail: { before: colorBefore, after: colorAfter },
    });
    // Reset
    demoSphere.material.color.set(0x6aaa7a);
  } else {
    results.push({ test: 'update_object changes demo sphere color', pass: false, detail: 'demo-sphere ref not registered' });
  }

  // Test: demo object geometry change
  if (demoSphere) {
    const geomBefore = demoSphere.geometry.type;
    executeAiResponse('```scene-command\n[{"action":"update_object","params":{"id":"demo-sphere","geometry":"cone"}}]\n```');
    const geomAfter = demoSphere.geometry.type;
    results.push({
      test: 'update_object changes demo sphere geometry to cone',
      pass: geomAfter === 'ConeGeometry',
      detail: { before: geomBefore, after: geomAfter, isMesh: demoSphere.isMesh },
    });
    // Reset back to sphere
    updateDemoObject('demo-sphere', { geometry: 'sphere' });
  } else {
    results.push({ test: 'update_object changes demo sphere geometry to cone', pass: false, detail: 'demo-sphere ref not registered' });
  }

  return results;
}

function runTests() {
  console.group('🧪 Scene Command Test Suite');

  console.group('Parser Tests');
  const parserResults = testParser();
  parserResults.forEach((r) => {
    console.log(r.pass ? '✅' : '❌', r.test, r.pass ? '' : r.detail);
  });
  console.groupEnd();

  console.group('Executor Tests');
  const execResults = testExecutor();
  execResults.forEach((r) => {
    console.log(r.pass ? '✅' : '❌', r.test, r.pass ? '' : r.detail);
  });
  console.groupEnd();

  const all = [...parserResults, ...execResults];
  const passed = all.filter((r) => r.pass).length;
  console.log(`\n${passed}/${all.length} tests passed`);
  console.groupEnd();

  return all;
}

export function installTestHarness() {
  window.__scene = {
    inspect,
    exec,
    simulateAI,
    demoRefs: inspectAllDemoRefs,
    runTests,
    store: () => getStoreSnapshot(),
    parseCommands,
    resolveColor,
  };
  console.log('🎬 Scene test harness installed. Use __scene.runTests() or __scene.inspect()');
}
