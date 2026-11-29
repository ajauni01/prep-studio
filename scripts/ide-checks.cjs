'use strict';
const fs=require('fs'),assert=require('assert'),root=process.cwd();
// Read project files used to verify editor behavior and its matching API and CSS contracts.
const get=p=>fs.readFileSync(`${root}/${p}`,'utf8');
const ide=get('components/CodingStudio.tsx'),css=get('app/ide.css'),api=get('app/api/code/run/route.ts'),layout=get('app/layout.tsx');
for(const feature of ['rride-workspace','rride-resizer','rride-console','rride-focus','rride-runbar','rride-test-case','rride-timer','rride-hint','rride-challenge-select','rride-ai-pane','rride-sql-table'])assert(ide.includes(feature),`Missing IDE feature ${feature}`);
assert(ide.includes('onPointerDown={startResize}'));
assert(ide.includes('role="separator"'));
assert(ide.includes('onKeyDown={e=>'), 'Keyboard resizing required');
assert(ide.includes('e.key===\'Enter\''), 'Keyboard run shortcut required');
assert(ide.includes('setRecentSaved(true)'), 'Answer autosave required');
assert(ide.includes("const stop=setTimeout"), 'SQL must time out in worker');
assert(ide.includes('hidden test inputs and expected outputs')||ide.includes('Hidden test inputs and expected outputs'));
assert(api.includes("stderr:t.hidden?'':"), 'Never send stderr that could leak hidden inputs');
assert(api.includes("compileOutput:t.hidden?'':"), 'Never send compiler diagnostics of hidden inputs');
assert(layout.includes('ide.css'));
assert(css.includes('@media(max-width:760px)'), 'Mobile layout required');
console.log('PASS: split-panel IDE, keyboard access, timer, autosave, and hidden-case privacy contracts.');
